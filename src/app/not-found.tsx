import { Empty } from "@/components/empty";
import { getT } from "@/lib/server/i18n";
import { getSession } from "@/lib/server/auth";

export default async function NotFound() {
  const t = await getT();
  const session = await getSession();
  return <Empty art="lost" title={t("We can't find that page")} text={t("It may have been removed, or the link is wrong.")} href={session ? "/home" : "/"} action={t("Home")} />;
}
