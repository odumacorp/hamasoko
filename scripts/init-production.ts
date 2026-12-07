// First run of a live database: the lists the app needs and one admin account.
// Safe to run on every start: it only adds what is missing and never changes or removes data.
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { CATEGORIES, PROHIBITED, SYNONYMS } from "../prisma/seed/data";
import { normalizePhone } from "../src/lib/domain/format";

const db = new PrismaClient();

async function main() {
  if ((await db.category.count()) === 0)
    await db.category.createMany({
      data: CATEGORIES.map(([slug, name, nameSw, icon, tint], sort) => ({ id: `cat-${slug}`, slug, name, nameSw, icon, tint, sort })),
    });
  if ((await db.synonym.count()) === 0) await db.synonym.createMany({ data: SYNONYMS.map(([term, means]) => ({ term, means })) });
  if ((await db.prohibitedItem.count()) === 0)
    await db.prohibitedItem.createMany({ data: PROHIBITED.map(([label, keywords]) => ({ label, keywords })) });

  if ((await db.user.count({ where: { role: "admin" } })) > 0) return;
  const phone = normalizePhone(process.env.ADMIN_PHONE ?? "");
  const password = process.env.ADMIN_PASSWORD ?? "";
  if (!phone || password.length < 8) {
    console.warn("No admin yet. Set ADMIN_PHONE and ADMIN_PASSWORD (8 characters or more), then restart.");
    return;
  }
  await db.user.create({
    data: {
      phone,
      email: (process.env.ADMIN_EMAIL || "admin@odumacorp.com").toLowerCase(),
      passwordHash: await bcrypt.hash(password, 10),
      role: "admin",
      verified: true,
      approvalStatus: "approved",
      phoneVerified: true,
      profile: { create: { firstName: "Oduma", lastName: "Admin" } },
    },
  });
  console.log("Admin account created.");
}

main().finally(() => db.$disconnect());
