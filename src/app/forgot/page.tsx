import { getT } from "@/lib/server/i18n";
import { PageTop } from "@/components/shell";
import { Forgot } from "@/components/auth-forms";

export const metadata = { title: "Forgot password" };

export default async function Page() {
  const t = await getT();
  return (
    <div className="mx-auto max-w-md">
      <PageTop title={t("Forgot password?")} fallback="/signin" />
      <Forgot />
    </div>
  );
}
