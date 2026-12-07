import { requireAdmin } from "@/lib/server/auth";
import { getSettings } from "@/lib/server/settings";
import { getT } from "@/lib/server/i18n";
import { PageTop } from "@/components/shell";
import { AdminForm } from "@/components/admin-forms";

export const metadata = { title: "Settings" };

export default async function Page() {
  await requireAdmin("/admin/settings");
  const t = await getT();
  const s = await getSettings();
  return (
    <div className="max-w-lg">
      <PageTop title={t("Settings")} fallback="/admin" />
      <AdminForm path="admin/settings" method="PUT" submit="Save" fields={[
        { name: "reservationHours", label: "Reservation hours", type: "number", value: s.reservationHours, help: "How long an item is held for a chosen buyer." },
        { name: "imageLimit", label: "Photos per item", type: "number", value: s.imageLimit, help: "From 1 to 10." },
        { name: "autoApproveVerified", label: "Approve verified users' items automatically", type: "checkbox", value: s.autoApproveVerified },
        { name: "hideEndedSales", label: "Hide unsold items after the last pickup day", type: "checkbox", value: s.hideEndedSales },
      ]} />
    </div>
  );
}
