"use client";
import { useEffect, useRef, useState } from "react";
import { HelpCircle, Tag, ShoppingBag } from "lucide-react";
import { useT } from "./providers";
import { Sheet, Tabs } from "./ui";
import { Art, type ArtName } from "./illustrations";

type Side = "seller" | "buyer";
export const STEPS: Record<Side, { art: ArtName; text: string }[]> = {
  seller: [
    { art: "calendar", text: "Tell us your move date and area." },
    { art: "camera", text: "Take a photo and set a price for each item." },
    { art: "choose", text: "Choose a buyer from the people who are interested." },
  ],
  buyer: [
    { art: "map", text: "Look around you on the map or the list." },
    { art: "hand", text: "Tap \"I'm interested\" or make an offer." },
    { art: "chat", text: "Chat, collect and pay." },
  ],
};

export function StepCards({ initial = "seller" }: { initial?: Side }) {
  const t = useT();
  const [side, setSide] = useState<Side>(initial);
  return (
    <div className="space-y-4">
      <Tabs label={t("How it works")} value={side} onChange={setSide} tabs={[
        { id: "seller", label: t("I'm selling"), icon: <Tag size={18} aria-hidden /> },
        { id: "buyer", label: t("I'm buying"), icon: <ShoppingBag size={18} aria-hidden /> },
      ]} />
      <ol className="grid gap-3 md:grid-cols-3">
        {STEPS[side].map((s, i) => (
          <li key={s.text} className="card flex items-center gap-4 p-4 md:flex-col md:text-center">
            <Art name={s.art} className="h-20 w-28 shrink-0 md:h-28 md:w-full" />
            <p className="font-medium"><span className="mr-2 inline-flex h-7 w-7 items-center justify-center rounded-full bg-coral-600 text-sm text-white">{i + 1}</span>{t(s.text)}</p>
          </li>
        ))}
      </ol>
    </div>
  );
}

export function HowItWorksLink({ side = "buyer", className = "" }: { side?: Side; className?: string }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={`tap-link text-sm ${className}`} onClick={() => setOpen(true)}>
        <HelpCircle size={18} aria-hidden /> {t("How it works")}
      </button>
      {open && <Sheet title={t("How it works")} onClose={() => setOpen(false)}><StepCards initial={side} /></Sheet>}
    </>
  );
}

const SEEN = "hs_walkthrough";

/** Three swipeable screens shown on the first visit. */
export function Walkthrough() {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [page, setPage] = useState(0);
  const strip = useRef<HTMLDivElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (!localStorage.getItem(SEEN)) setOpen(true);
  }, []);
  useEffect(() => {
    if (open && !dialog.current?.open) dialog.current?.showModal();
  }, [open]);
  if (!open) return null;
  const close = () => {
    localStorage.setItem(SEEN, "1");
    setOpen(false);
  };
  const screens = [
    { art: "boxes" as ArtName, title: "Moving out?", text: "Sell what you won't carry: tell us your move date, add photos and prices." },
    { art: "map" as ArtName, title: "Find items near you", text: "Browse the map or the list and tap \"I'm interested\"." },
    { art: "chat" as ArtName, title: "Meet, check and pay", text: "The seller chooses a buyer. Then you chat, collect and pay." },
  ];
  const go = (n: number) => strip.current?.scrollTo({ left: n * strip.current.clientWidth, behavior: "smooth" });
  return (
    <dialog ref={dialog} aria-label={t("Welcome")} onCancel={close} data-testid="walkthrough"
      className="w-[min(94vw,26rem)] rounded-card p-0 shadow-soft backdrop:bg-ink/60">
      <div ref={strip} className="flex snap-x snap-mandatory overflow-x-auto [scrollbar-width:none]"
        onScroll={(e) => setPage(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}>
        {screens.map((s) => (
          <section key={s.title} className="w-full shrink-0 snap-center p-6 text-center">
            <Art name={s.art} className="mx-auto h-40" />
            <h2 className="mt-3">{t(s.title)}</h2>
            <p className="mt-1 text-muted">{t(s.text)}</p>
          </section>
        ))}
      </div>
      <div className="flex justify-center gap-2" aria-hidden>
        {screens.map((s, i) => <span key={s.title} className={`h-2 rounded-full ${i === page ? "w-6 bg-teal-600" : "w-2 bg-teal-200"}`} />)}
      </div>
      <div className="flex justify-between gap-3 p-4">
        <button type="button" className="btn btn-quiet" onClick={close}>{t("Skip")}</button>
        <button type="button" className="btn btn-primary" onClick={() => (page >= screens.length - 1 ? close() : go(page + 1))}>
          {page >= screens.length - 1 ? t("Get started") : t("Next")}
        </button>
      </div>
    </dialog>
  );
}
