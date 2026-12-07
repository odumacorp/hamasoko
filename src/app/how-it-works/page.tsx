import Link from "next/link";
import { PageTop } from "@/components/shell";
import { StepCards } from "@/components/how-it-works";
import { getT } from "@/lib/server/i18n";

export const metadata = { title: "How it works" };

export default async function Page() {
  const t = await getT();
  return (
    <div className="space-y-4">
      <PageTop title={t("How it works")} fallback="/" />
      <StepCards />
      <div className="flex flex-col gap-3 sm:flex-row">
        <Link href="/sell" className="btn btn-accent">{t("Sell my things")}</Link>
        <Link href="/browse" className="btn btn-primary">{t("Find items")}</Link>
      </div>
    </div>
  );
}
