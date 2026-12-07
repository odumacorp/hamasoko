import { TextPage } from "@/components/text-page";

export const metadata = { title: "Privacy policy" };

export default function Page() {
  return (
    <TextPage title="Privacy policy" sections={[
      ["What we keep", "Your name, phone number, password (stored scrambled), the sales and items you post, your messages, and a record of how the app is used."],
      ["Your phone number and address", "Your number and exact pickup spot are shown only after a seller chooses a buyer, and only to those two people. Oduma Corp staff can see them to give support."],
      ["Photos", "We remove the location data stored inside photos before saving them."],
      ["Usage records", "We count page views, searches and taps to improve the app. We do not use outside tracking companies."],
      ["Who processes your data", "SMS messages pass through our SMS provider, and M-Pesa payments through Safaricom. Map images come from OpenStreetMap."],
      ["Your choices", "You can choose how we notify you, turn off SMS by replying STOP, and ask us to delete your account. Your rights under the Kenya Data Protection Act, 2019 apply."],
    ]} />
  );
}
