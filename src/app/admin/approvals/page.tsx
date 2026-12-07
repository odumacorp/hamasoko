import { db } from "@/lib/server/db";
import { requireAdmin } from "@/lib/server/auth";
import { thumbUrl } from "@/lib/server/queries";
import { getT } from "@/lib/server/i18n";
import { displayPhone, formatKes } from "@/lib/domain/format";
import { PageTop } from "@/components/shell";
import { ApprovalQueue } from "@/components/admin-forms";

export const metadata = { title: "Approvals" };

export default async function Approvals() {
  await requireAdmin("/admin/approvals");
  const t = await getT();
  const [items, users] = await Promise.all([
    db.item.findMany({ where: { status: "pending", isBundle: false }, include: { images: { orderBy: { order: "asc" }, take: 1 }, sale: { include: { seller: { include: { profile: true } }, location: true } } }, orderBy: { createdAt: "asc" } }),
    db.user.findMany({ where: { approvalStatus: "pending", phoneVerified: true }, include: { profile: true }, orderBy: { createdAt: "asc" } }),
  ]);
  return (
    <div>
      <PageTop title={t("Approvals")} fallback="/admin" />
      <ApprovalQueue
        items={items.map((i) => ({
          id: i.id, title: i.name, href: `/items/${i.id}`, thumb: i.images[0] ? thumbUrl(i.images[0].url) : null,
          line: `${i.priceType === "free" ? t("Free") : formatKes(i.priceKes)} · ${i.sale.seller.profile?.firstName} · ${i.sale.location.area}`,
        }))}
        users={users.map((u) => ({ id: u.id, title: `${u.profile?.firstName} ${u.profile?.lastName}`, line: displayPhone(u.phone), href: `/admin/users/${u.id}` }))}
      />
    </div>
  );
}
