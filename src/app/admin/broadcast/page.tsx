import { requireAdmin } from "@/lib/server/auth";
import { getT } from "@/lib/server/i18n";
import { PageTop } from "@/components/shell";
import { Broadcast } from "@/components/broadcast";

export const metadata = { title: "Announcements" };

export default async function Page() {
  await requireAdmin("/admin/broadcast");
  const t = await getT();
  return (
    <div className="max-w-lg">
      <PageTop title={t("Announcements")} fallback="/admin" />
      <Broadcast />
    </div>
  );
}
