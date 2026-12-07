import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import "./globals.css";
import { APP_NAME, COMPANY_NAME, TAGLINE } from "@/lib/config";
import { dictionary } from "@/lib/i18n";
import { getLocale } from "@/lib/server/i18n";
import { getSession } from "@/lib/server/auth";
import { APP_URL, DEMO_MODE } from "@/lib/server/env";
import { Providers } from "@/components/providers";
import { AssistBanner, BottomNav, Footer, Header } from "@/components/shell";

export const metadata: Metadata = {
  metadataBase: new URL(APP_URL),
  title: { default: `${APP_NAME}: ${TAGLINE}`, template: `%s | ${APP_NAME}` },
  description: `Sell what you won't carry when you move, and find good second-hand items from neighbours in Kenya. A product of ${COMPANY_NAME}.`,
  applicationName: APP_NAME,
  authors: [{ name: COMPANY_NAME }],
  appleWebApp: { capable: true, title: APP_NAME, statusBarStyle: "default" },
  icons: { icon: "/icons/icon.svg", apple: "/icons/apple-touch-icon.png" },
};

export const viewport: Viewport = { themeColor: "#1F7A72", width: "device-width", initialScale: 1 };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();
  const session = await getSession();
  const large = (await cookies()).get("hs_text")?.value === "large";
  const viewer = session
    ? { id: session.user.id, name: session.user.profile?.firstName ?? "", role: session.actor.role, helping: session.helping }
    : null;
  return (
    <html lang={locale} data-text={large ? "large" : "normal"}>
      <body>
        <Providers locale={locale} dict={dictionary(locale)} viewer={viewer} demo={DEMO_MODE}>
          <Header />
          <AssistBanner />
          <main id="main" className="mx-auto min-h-[70vh] w-full max-w-6xl px-3 py-4 sm:px-4">{children}</main>
          <div className="pb-20 md:pb-0">
            <Footer />
          </div>
          <BottomNav />
        </Providers>
      </body>
    </html>
  );
}
