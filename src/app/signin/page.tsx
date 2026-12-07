import { redirect } from "next/navigation";
import { getSession } from "@/lib/server/auth";
import { getT } from "@/lib/server/i18n";
import { PageTop } from "@/components/shell";
import { SignIn } from "@/components/auth-forms";

export const metadata = { title: "Sign in" };

export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  if (await getSession()) redirect("/home");
  const t = await getT();
  return (
    <div className="mx-auto max-w-md">
      <PageTop title={t("Sign in")} fallback="/" />
      <SignIn next={(await searchParams).next} />
    </div>
  );
}
