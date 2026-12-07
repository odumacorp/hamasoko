import { cookies } from "next/headers";
import { translate, type Locale, type Vars } from "../i18n";

export async function getLocale(): Promise<Locale> {
  return (await cookies()).get("hs_lang")?.value === "sw" ? "sw" : "en";
}

export async function getT() {
  const locale = await getLocale();
  return (key: string, vars?: Vars) => translate(locale, key, vars);
}
