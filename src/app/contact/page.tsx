import { Globe, Mail } from "lucide-react";
import { TextPage } from "@/components/text-page";
import { COMPANY_NAME, COMPANY_URL, SUPPORT_EMAIL } from "@/lib/config";

export const metadata = { title: "Contact" };

export default function Page() {
  return (
    <TextPage title="Contact" sections={[["Talk to us", "Oduma Corp runs {app}. Write to us if you need help, want an agent to post for you, or have a concern about someone."]]}>
      <p className="flex flex-col gap-3 sm:flex-row">
        <a className="btn btn-primary" href={`mailto:${SUPPORT_EMAIL}`}><Mail size={20} aria-hidden /> {SUPPORT_EMAIL}</a>
        <a className="btn btn-quiet" href={COMPANY_URL} target="_blank" rel="noopener noreferrer"><Globe size={20} aria-hidden /> {COMPANY_NAME}</a>
      </p>
    </TextPage>
  );
}
