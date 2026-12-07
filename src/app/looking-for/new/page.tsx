import { requireUser } from "@/lib/server/auth";
import { listCategories } from "@/lib/server/queries";
import { getT } from "@/lib/server/i18n";
import { AREAS } from "@/lib/areas";
import { PageTop } from "@/components/shell";
import { WantedForm } from "@/components/wanted-form";
import { HowItWorksLink } from "@/components/how-it-works";

export const metadata = { title: "Looking for" };

export default async function NewWanted() {
  const { user } = await requireUser("/looking-for/new");
  const t = await getT();
  const area = user.profile?.homeArea ?? "";
  const county = Object.keys(AREAS).find((c) => area in AREAS[c]) ?? "Nairobi";
  return (
    <div className="mx-auto max-w-xl">
      <PageTop title={t("What are you looking for?")} fallback="/browse?tab=wanted"><HowItWorksLink /></PageTop>
      <WantedForm categories={await listCategories()} county={county} area={area} />
    </div>
  );
}
