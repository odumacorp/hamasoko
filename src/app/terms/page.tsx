import { TextPage } from "@/components/text-page";

export const metadata = { title: "Terms" };

export default function Page() {
  return (
    <TextPage title="Terms" sections={[
      ["What {app} does", "{app} helps people find each other. The sale is between the seller and the buyer. Oduma Corp does not own, check or deliver the items."],
      ["What you may sell", "Only things that are yours to sell. No weapons, drugs, stolen goods or fittings that belong to the landlord."],
      ["Honesty", "Describe items truthfully, keep your promises about pickup, and rate fairly."],
      ["Payments", "Pay only after inspecting the item. Oduma Corp does not hold money for you."],
      ["Account rules", "We may remove items, pause or close accounts that break these terms or put others at risk."],
    ]} />
  );
}
