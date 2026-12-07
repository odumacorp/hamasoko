import Link from "next/link";
import { PageTop } from "@/components/shell";
import { Art } from "@/components/illustrations";
import { getT } from "@/lib/server/i18n";

export const metadata = { title: "Offline" };

export default async function Page() {
  const t = await getT();
  return (
    <div>
    <PageTop title="" fallback="/" />
    <div className="card flex flex-col items-center gap-3 p-8 text-center">
      <Art name="lost" />
      <h1>{t("You are offline")}</h1>
      <p className="text-muted">{t("Pages you opened before still work. Check your connection and try again.")}</p>
      <Link href="/home" className="btn btn-primary">{t("Home")}</Link>
    </div>
    </div>
  );
}
