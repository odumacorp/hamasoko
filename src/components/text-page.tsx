import Link from "next/link";
import { PageTop } from "./shell";
import { getT } from "@/lib/server/i18n";

export async function TextPage({ title, sections, children }: { title: string; sections: [string, string][]; children?: React.ReactNode }) {
  const t = await getT();
  return (
    <article className="mx-auto max-w-2xl">
      <PageTop title={t(title)} fallback="/" crumbs={[{ label: t("Home"), href: "/" }, { label: t(title) }]} />
      <div className="space-y-5">
        {sections.map(([heading, text]) => (
          <section key={heading}>
            <h2>{t(heading)}</h2>
            <p className="mt-1 text-muted">{t(text)}</p>
          </section>
        ))}
        {children}
        <p><Link href="/how-it-works" className="tap-link">{t("How it works")}</Link></p>
      </div>
    </article>
  );
}
