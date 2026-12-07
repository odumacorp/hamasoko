import { requireAdmin } from "@/lib/server/auth";
import { getT } from "@/lib/server/i18n";
import { PageTop } from "@/components/shell";
import { AdminForm } from "@/components/admin-forms";

export const metadata = { title: "Add user" };

export default async function NewUser() {
  await requireAdmin("/admin/users/new");
  const t = await getT();
  return (
    <div className="max-w-lg">
      <PageTop title={t("Add user")} fallback="/admin/users" crumbs={[{ label: t("Users"), href: "/admin/users" }, { label: t("Add user") }]} />
      <AdminForm path="admin/users" submit="Add user" success="User added." onResult="password" reset fields={[
        { name: "firstName", label: "First name" },
        { name: "lastName", label: "Last name" },
        { name: "phone", label: "Phone number", type: "tel", help: "For example: 0712 345 678." },
        { name: "password", label: "Password", type: "password", help: "Leave empty to create a temporary one." },
        { name: "role", label: "Role", type: "select", options: [["member", "Member"], ["admin", "Admin"]] },
        { name: "assisted", label: "No smartphone (assisted)", type: "checkbox", help: "They get updates by SMS." },
        { name: "verified", label: "Verified", type: "checkbox" },
      ]} />
    </div>
  );
}
