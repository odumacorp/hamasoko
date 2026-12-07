import Link from "next/link";
import { TextPage } from "@/components/text-page";
import { getT } from "@/lib/server/i18n";

export const metadata = { title: "Help" };

export default async function Page() {
  const t = await getT();
  return (
    <TextPage title="Help" sections={[
      ["Selling your things", "Tap Sell, tell us your move date and area, then take a photo and set a price for each item. When people are interested, open the item and choose one."],
      ["Buying", "Search or open the map. Tap an item, then \"I'm interested\". If the seller chooses you, you will see their phone number and the pickup spot."],
      ["Paying safely", "Inspect the item before you pay. Pay cash or M-Pesa at pickup. Never send a deposit to someone you haven't met."],
      ["If something goes wrong", "Open the item or the chat and tap Report. Oduma Corp staff will look at it and reply."],
      ["Help without a smartphone", "An agent can post your items and manage buyers for you. You get updates by SMS and can reply by SMS."],
    ]}>
      <p><Link href="/contact" className="btn btn-primary">{t("Contact us")}</Link></p>
    </TextPage>
  );
}
