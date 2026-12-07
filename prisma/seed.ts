import { randomBytes } from "node:crypto";
/** Demo data: Kenyan moving sales, buyers, history and 30 days of activity. */
import { existsSync } from "node:fs";
import { rm } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

if (existsSync(".env")) process.loadEnvFile(".env");

import { db } from "../src/lib/server/db";
import { hashPassword } from "../src/lib/server/auth";
import { publicPrefix, savePhoto, uploadDir } from "../src/lib/server/storage";
import { offsetPoint } from "../src/lib/domain/geo";
import { normalize } from "../src/lib/domain/search";
import { areaCentre } from "../src/lib/areas";
import { DEMO_ACCOUNTS } from "../src/lib/demo";
import { itemSvg } from "./seed/art";
import { CATEGORIES, SYNONYMS, PROHIBITED, PEOPLE, SALES, WANTED } from "./seed/data";

// A fixed sequence, so every run builds the same data.
let state = 42;
const random = () => ((state = (state * 48271) % 2147483647) - 1) / 2147483646;
const pick = <T>(list: T[]) => list[Math.floor(random() * list.length)];
const between = (a: number, b: number) => a + Math.floor(random() * (b - a + 1));

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const START = Date.now();
const ago = (days: number, hours = 0) => new Date(START - days * DAY - hours * HOUR);
const dayFromNow = (n: number) => {
  const d = new Date(START + 3 * HOUR + n * DAY).toISOString().slice(0, 10);
  return new Date(`${d}T09:00:00.000Z`);
};

async function clear() {
  const models = [
    "review", "sale", "payment", "reservation", "interest", "match", "message", "conversation", "favorite", "itemImage", "item",
    "movingSale", "location", "lookingFor", "category", "notification", "pushSubscription", "block", "reportNote", "report",
    "synonym", "prohibitedItem", "setting", "analyticsEvent", "auditLog", "smsLog", "otp", "session", "profile", "user",
  ] as const;
  for (const m of models) await (db[m] as unknown as { deleteMany: () => Promise<unknown> }).deleteMany();
}

async function photo(ownerId: string, name: string, kind: string, seed: number, shot: number) {
  const url = `${publicPrefix()}u/${ownerId}/${name}.jpg`;
  // Pictures from an earlier run are reused on local disk.
  if (process.env.STORAGE_DRIVER !== "s3" && existsSync(path.join(uploadDir(), "u", ownerId, `${name}_t.jpg`))) return url;
  const jpg = await sharp(Buffer.from(itemSvg(kind, seed, shot))).jpeg({ quality: 88 }).toBuffer();
  return savePhoto(jpg, ownerId, name);
}

async function main() {
  const production = process.env.NODE_ENV === "production" && process.env.DEMO_MODE !== "true";
  if (production) throw new Error("Refusing to load demo data into a live database.");
  if (process.argv.includes("--if-empty") && (await db.user.count()) > 0) {
    console.log("Database already has data, nothing to seed.");
    return;
  }
  // Seeding empties every table, so a shared database must be asked for by name.
  const local = (process.env.DATABASE_URL ?? "").startsWith("file:");
  if (!local && !process.argv.includes("--replace-all-data") && (await db.user.count()) > 0)
    throw new Error("This database already has data. Add --replace-all-data to erase it and load the demo.");
  await clear();
  if (process.argv.includes("--fresh-images")) await rm(uploadDir(), { recursive: true, force: true });

  const categories = new Map<string, { id: string; name: string; nameSw: string }>();
  for (const [sort, [slug, name, nameSw, icon, tint]] of CATEGORIES.entries())
    categories.set(slug, await db.category.create({ data: { id: `cat-${slug}`, slug, name, nameSw, icon, tint, sort } }));
  await db.synonym.createMany({ data: SYNONYMS.map(([term, means]) => ({ term, means })) });
  await db.prohibitedItem.createMany({ data: PROHIBITED.map(([label, keywords]) => ({ label, keywords })) });

  const memberHash = await hashPassword("demo1234");
  // The staff password comes from the environment and is never written into the code.
  const adminPassword = process.env.ADMIN_PASSWORD || randomBytes(12).toString("base64url");
  const adminHash = await hashPassword(adminPassword);
  if (!process.env.ADMIN_PASSWORD) console.log(`ADMIN_PASSWORD is not set. Temporary admin password: ${adminPassword}`);
  const users = new Map<string, string>();
  for (const [index, person] of PEOPLE.entries()) {
    const demo = DEMO_ACCOUNTS.find((a) => a.key === person.key);
    const centre = areaCentre(person.county, person.area)!;
    const admin = person.key === "admin";
    const id = `demo-${person.key}`;
    users.set(person.key, id);
    await db.user.create({
      data: {
        id,
        phone: admin ? "+254711000000" : (demo?.phone ?? `+2547220000${String(index).padStart(2, "0")}`),
        email: admin ? "admin@odumacorp.com" : null,
        passwordHash: admin ? adminHash : memberHash,
        role: admin ? "admin" : "member",
        verified: person.verified ?? true,
        approvalStatus: person.pending ? "pending" : "approved",
        phoneVerified: true,
        assisted: person.key === "okello",
        createdAt: ago(person.pending ? 0 : between(2, 29)),
        lastActiveAt: ago(0, between(0, 90)),
        profile: {
          create: {
            firstName: person.first, lastName: person.last, homeLat: centre.lat, homeLng: centre.lng, homeArea: person.area,
            notifySms: person.key === "okello", chatBySms: person.key === "okello",
          },
        },
      },
    });
  }
  const user = (key: string) => users.get(key)!;
  const adminId = user("admin");

  const items = new Map<string, { id: string; saleId: string; sellerId: string; name: string; priceKes: number; priceType: string; area: string }>();
  let n = 0;
  for (const [saleIndex, s] of SALES.entries()) {
    const sellerId = user(s.seller);
    const centre = areaCentre(s.county, s.area)!;
    // Each pin sits a few hundred metres from the estate centre.
    const exact = { lat: centre.lat + (random() - 0.5) * 0.006, lng: centre.lng + (random() - 0.5) * 0.006 };
    const approx = offsetPoint(exact, random(), random());
    const location = await db.location.create({ data: { county: s.county, area: s.area, landmark: s.landmark, ...exact, approxLat: approx.lat, approxLng: approx.lng } });
    const assistedById = s.seller === "okello" ? adminId : null;
    const sale = await db.movingSale.create({
      data: {
        id: `sale-${s.seller}-${saleIndex}`, sellerId, locationId: location.id, assistedById,
        moveOutDate: dayFromNow(s.moveIn), lastPickupDate: dayFromNow(s.moveIn), pickupTimes: s.times, note: s.note, ownerConfirmed: true,
        bundleEnabled: !!s.bundle, bundlePriceKes: s.bundle ?? null, endedNotified: s.moveIn < 0, endingNotified: s.moveIn <= 3,
        createdAt: ago(between(3, 20)),
      },
    });
    for (const it of s.items) {
      n += 1;
      const category = categories.get(it.category)!;
      const count = it.photos ?? between(3, 6);
      const images = [];
      for (let shot = 0; shot < count; shot++)
        images.push({ url: await photo(sellerId, `item${n}-${shot}`, it.art, n, shot), order: shot, isCover: shot < 2 });
      const status = it.status ?? "available";
      const publishedAt = ["draft", "pending"].includes(status) ? null : ago(between(0, 12), between(1, 20));
      const price = it.type === "free" ? 0 : it.price;
      const item = await db.item.create({
        data: {
          id: `item-${n}`, saleId: sale.id, categoryId: category.id, name: it.name, condition: it.condition ?? "good",
          priceType: it.type ?? "fixed", priceKes: price, originalPriceKes: it.was ?? price, priceDroppedAt: it.was ? ago(1) : null,
          brand: it.brand ?? "", size: it.size ?? "", quantity: it.quantity ?? 1, status, assistedById,
          searchText: normalize(`${it.name} ${it.brand ?? ""} ${category.name} ${category.nameSw}`),
          views: status === "draft" ? 0 : between(4, 90), createdAt: publishedAt ?? ago(0, between(1, 30)), publishedAt,
          images: { create: images },
        },
      });
      items.set(it.name, { id: item.id, saleId: sale.id, sellerId, name: it.name, priceKes: price, priceType: it.type ?? "fixed", area: s.area });
    }
    if (s.bundle) {
      const parts = await db.item.findMany({ where: { saleId: sale.id, status: "available" }, include: { images: { orderBy: { order: "asc" }, take: 1 } } });
      await db.item.create({
        data: {
          id: `bundle-${s.seller}`, saleId: sale.id, categoryId: parts[0].categoryId, name: "Everything in one bundle", isBundle: true,
          priceKes: s.bundle, originalPriceKes: s.bundle, quantity: parts.length, status: "available", publishedAt: ago(2),
          searchText: normalize(`bundle ${parts.map((p) => p.name).join(" ")}`),
          images: { create: parts.slice(0, 10).map((p, order) => ({ url: p.images[0].url, order, isCover: order < 2 })) },
        },
      });
    }
  }
  const item = (name: string) => {
    const found = items.get(name);
    if (!found) throw new Error(`Seed item missing: ${name}`);
    return found;
  };

  const interest = async (itemName: string, buyer: string, position: number, extra: { offer?: number; status?: string; when?: string; message?: string; days?: number } = {}) =>
    db.interest.create({
      data: {
        itemId: item(itemName).id, buyerId: user(buyer), queuePosition: position, offerKes: extra.offer, status: extra.status ?? "waiting",
        pickupTime: extra.when ?? "", message: extra.message ?? "", createdAt: ago(extra.days ?? 1, 10 - position),
      },
    });

  // Waiting lines
  await interest("5-seater sofa set", "kevin", 1, { offer: 22000, when: "Saturday morning", message: "I can arrange a pickup truck." });
  await interest("5-seater sofa set", "mercy", 2, { offer: 25000, when: "This evening" });
  await interest("5-seater sofa set", "otieno", 3);
  await interest("Double-door fridge", "grace", 1, { offer: 18000 });
  await interest("Double-door fridge", "mercy", 2);
  await interest("Study desk with drawers", "grace", 1, { message: "Is the price final?" });
  await interest("TV stand with shelves", "grace", 1);
  await interest("Two-burner gas cooker", "kevin", 1, { offer: 2800 });
  await interest("Washing machine 7 kg", "otieno", 1, { offer: 17000 });

  // Reservations
  const reserve = async (itemName: string, buyer: string, waiting: string[], hours: number) => {
    const chosen = await interest(itemName, buyer, 1, { status: "chosen", days: 2 });
    for (const [i, other] of waiting.entries()) await interest(itemName, other, i + 2);
    await db.item.update({ where: { id: item(itemName).id }, data: { status: "reserved" } });
    await db.reservation.create({ data: { itemId: item(itemName).id, interestId: chosen.id, buyerId: user(buyer), expiresAt: new Date(START + hours * HOUR), createdAt: ago(0, 2) } });
  };
  await reserve("Microwave oven 20 L", "grace", ["mercy", "otieno"], 22);
  await reserve("6-seater dining table", "mercy", ["kevin"], 20);
  await reserve("Office chair", "otieno", [], 18);

  // Completed pickups with ratings
  const sold: [string, string, number, string, string][] = [
    ["Coffee table", "grace", 3, "Exactly as described.", "Came on time."],
    ["Standing fan", "kevin", 6, "Works well, thank you.", "Friendly and quick."],
    ["Bookshelf", "mercy", 9, "Good condition.", "Easy to deal with."],
    ["Baby cot with mattress", "otieno", 12, "Clean and sturdy.", "Paid as agreed."],
    ["Box of storybooks", "grace", 5, "My children love them.", ""],
    ["Flat screen TV 43 inch", "kevin", 15, "Picture is very clear.", "Great buyer."],
    ["Electric kettle", "mercy", 2, "", "Polite."],
  ];
  for (const [i, [name, buyer, daysAgo, fromBuyer, fromSeller]] of sold.entries()) {
    const it = item(name);
    const chosen = await interest(name, buyer, 1, { status: "bought", days: daysAgo + 1 });
    const done = ago(daysAgo);
    await db.item.update({ where: { id: it.id }, data: { status: "sold", soldAt: done, publishedAt: ago(daysAgo + between(1, 6)) } });
    const reservation = await db.reservation.create({
      data: { itemId: it.id, interestId: chosen.id, buyerId: user(buyer), status: "completed", expiresAt: done, createdAt: ago(daysAgo, 5), endedAt: done, sellerCollectedAt: done, buyerCollectedAt: done },
    });
    if (it.priceType !== "free")
      await db.payment.create({ data: { reservationId: reservation.id, method: i % 2 ? "mpesa" : "cash", mpesaCode: i % 2 ? `SIM${1000 + i}KE` : null, amountKes: it.priceKes, createdAt: done } });
    const deal = await db.sale.create({ data: { reservationId: reservation.id, itemId: it.id, sellerId: it.sellerId, buyerId: user(buyer), amountKes: it.priceKes, completedAt: done } });
    // The newest pickup is left unrated so the rating step can be tried.
    if (i < sold.length - 1) {
      await db.review.create({ data: { dealId: deal.id, authorId: user(buyer), subjectId: it.sellerId, stars: i % 3 === 2 ? 4 : 5, comment: fromBuyer, createdAt: done } });
      await db.review.create({ data: { dealId: deal.id, authorId: it.sellerId, subjectId: user(buyer), stars: i % 4 === 3 ? 4 : 5, comment: fromSeller, createdAt: done } });
    }
  }

  for (const w of WANTED) {
    const centre = areaCentre(w.county, w.area)!;
    await db.lookingFor.create({
      data: {
        userId: user(w.user), title: w.title, categoryId: categories.get(w.category)!.id, maxPriceKes: w.max, county: w.county, area: w.area,
        ...centre, radiusKm: w.km, neededBy: w.inDays ? dayFromNow(w.inDays) : null, createdAt: ago(between(0, 10)),
      },
    });
  }

  const chat = async (itemName: string, buyer: string, lines: [("buyer" | "seller"), string][]) => {
    const it = item(itemName);
    const c = await db.conversation.create({ data: { saleId: it.saleId, itemId: it.id, buyerId: user(buyer), sellerId: it.sellerId, createdAt: ago(1), lastMessageAt: ago(0, 2) } });
    for (const [i, [who, body]] of lines.entries())
      await db.message.create({
        data: {
          conversationId: c.id, senderId: who === "buyer" ? user(buyer) : it.sellerId, body, createdAt: ago(0, lines.length - i + 1),
          readAt: i < lines.length - 1 ? ago(0, 1) : null, channel: it.sellerId === user("okello") && who === "seller" ? "sms" : "app",
        },
      });
    return c.id;
  };
  const kevinChat = await chat("5-seater sofa set", "kevin", [["buyer", "Is it still available?"], ["seller", "Yes it is. You can see it any evening."], ["buyer", "Can I come this evening?"]]);
  await chat("Microwave oven 20 L", "grace", [["buyer", "Does it heat well?"], ["seller", "Yes, we used it this morning."]]);
  await chat("Wooden stools (set of 3)", "kevin", [["buyer", "What's your last price?"], ["seller", "KES 1,800 for all three."]]);

  await db.favorite.createMany({
    data: [
      { userId: user("kevin"), itemId: item("5-seater sofa set").id },
      { userId: user("kevin"), itemId: item("Bed 5x6 with mattress").id },
      { userId: user("grace"), saleId: item("Double-door fridge").saleId },
    ],
  });

  const report = await db.report.create({
    data: { reporterId: user("grace"), againstId: user("wambui"), itemId: item("Two-seater sofa").id, type: "not_as_described", details: "The photos do not show a tear on the left arm that I saw when I visited.", createdAt: ago(1) },
  });
  await db.reportNote.create({ data: { reportId: report.id, authorId: adminId, body: "Asked the seller for a photo of the left arm.", audience: "internal", createdAt: ago(0, 20) } });

  const note = (key: string, type: string, params: object, href: string, hours: number, read = false) =>
    db.notification.create({ data: { userId: user(key), type, params: JSON.stringify(params), href, createdAt: ago(0, hours), readAt: read ? ago(0) : null } });
  await note("achieng", "interest", { name: "Kevin", item: "5-seater sofa set" }, `/my-sale/items/${item("5-seater sofa set").id}`, 5);
  await note("achieng", "sale_ending", {}, "/my-sale", 24, true);
  await note("kevin", "match", { item: "Bed 5x6 with mattress", price: "KES 14,000" }, `/items/${item("Bed 5x6 with mattress").id}`, 8);
  await note("kevin", "message", { name: "Achieng", text: "Yes it is. You can see it any evening." }, `/chats/${kevinChat}`, 3);
  await note("grace", "chosen", { item: "Microwave oven 20 L" }, `/items/${item("Microwave oven 20 L").id}`, 2);
  await note("brian", "interest", { name: "Grace", item: "Study desk with drawers" }, `/my-sale/items/${item("Study desk with drawers").id}`, 20);
  await note("fatuma", "announcement", { title: "Welcome to HamaSoko", text: "Add clear photos in daylight to sell faster." }, "/notifications", 50);

  await db.smsLog.createMany({
    data: [
      { direction: "out", phone: "+254711000006", body: "Someone is interested. Mercy is interested in your Wooden stools.", status: "sent (demo)", createdAt: ago(1) },
      { direction: "in", phone: "+254711000006", body: "Sawa, aje jioni.", status: "received", createdAt: ago(0, 20) },
    ],
  });
  await db.auditLog.create({ data: { adminId, adminName: "Wanja Odhiambo", action: "Started helping", targetType: "user", targetId: user("okello"), onBehalfOf: user("okello"), detail: "Mzee Okello", createdAt: ago(3) } });

  // Thirty days of activity for the dashboards.
  const live = await db.item.findMany({ where: { status: { in: ["available", "reserved", "sold"] }, isBundle: false }, include: { sale: { include: { location: true } } } });
  const buyers = ["kevin", "grace", "mercy", "otieno", "achieng", "brian"].map(user);
  const terms = ["sofa", "bed", "kitanda", "fridge", "friji", "table", "meza", "tv", "cooker", "jiko", "desk", "wardrobe"];
  const events: { type: string; userId?: string; anonId?: string; itemId?: string; saleId?: string; area?: string; term?: string; path?: string; createdAt: Date }[] = [];
  for (let day = 29; day >= 0; day--) {
    const visits = between(14, 24) + Math.floor((29 - day) / 2);
    for (let v = 0; v < visits; v++) {
      const it = pick(live);
      const who = random() < 0.6 ? { userId: pick(buyers) } : { anonId: `anon-${between(1, 60)}` };
      const createdAt = ago(day, day === 0 ? random() * 2 : random() * 12);
      const base = { ...who, itemId: it.id, saleId: it.saleId, area: it.sale.location.area, createdAt };
      events.push({ ...who, type: "page_view", path: pick(["/", "/home", "/browse", "/map"]), createdAt });
      if (random() < 0.7) events.push({ ...base, type: "card_click" }, { ...base, type: "item_view" });
      if (random() < 0.22) events.push({ ...who, type: "search", term: pick(terms), area: it.sale.location.area, createdAt });
      if (random() < 0.12) events.push({ ...who, type: "map_use", createdAt });
      if (random() < 0.06) events.push({ ...base, type: "share" });
      if (random() < 0.16) events.push({ ...base, type: "item_view" }, { ...base, type: "interest" });
      if (random() < 0.06) events.push({ ...base, type: "chat_start" });
      if (random() < 0.05) events.push({ ...base, type: "item_view" }, { ...base, type: "interest" }, { ...base, type: "reservation" });
      if (random() < 0.025) events.push({ ...base, type: "item_view" }, { ...base, type: "interest" }, { ...base, type: "reservation" }, { ...base, type: "sale" });
    }
  }
  await db.analyticsEvent.createMany({ data: events });

  const total = await db.item.count();
  console.log(`Seeded ${PEOPLE.length} people, ${SALES.length} sales, ${total} items and ${events.length} activity records.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
