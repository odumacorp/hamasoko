"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Flag, HandHeart, MessageCircle, Phone, Navigation, ShieldAlert, Banknote, Smartphone, CheckCircle2, Ban } from "lucide-react";
import { api } from "@/lib/client/api";
import { REPORT_LABELS, REPORT_TYPES } from "@/lib/config";
import { displayPhone, formatKes } from "@/lib/domain/format";
import { useApp, useT } from "./providers";
import { ActionButton, Field, Sheet, StarPicker, useSubmit } from "./ui";
import { MapView } from "./map";

export function InterestButton({ itemId, priceType, loginHref }: { itemId: string; priceType: string; loginHref: string | null }) {
  const { t, toast } = useApp();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [offer, setOffer] = useState("");
  const [when, setWhen] = useState("");
  const [message, setMessage] = useState("");
  const { pending, errors, run } = useSubmit();
  return (
    <>
      <button type="button" className="btn btn-accent w-full text-lg" data-testid="interested" onClick={() => (loginHref ? router.push(loginHref) : setOpen(true))}>
        <HandHeart aria-hidden /> {t("I'm interested")}
      </button>
      {open && (
        <Sheet title={t("I'm interested")} onClose={() => setOpen(false)}>
          <form className="space-y-3" onSubmit={async (e) => {
            e.preventDefault();
            const ok = await run(async () => {
              await api(`items/${itemId}/interest`, "POST", { offerKes: offer ? Number(offer) : null, pickupTime: when, message });
              return true;
            });
            if (!ok) return;
            setOpen(false);
            toast(t("The seller has been told you are interested."));
            router.refresh();
          }}>
            <p className="text-muted">{t("Everything here is optional. You can just send.")}</p>
            {priceType !== "free" && (
              <Field label={t("Your offer (KES)")} optional help={t("Leave empty to pay the asking price.")} error={errors.offerKes}>
                {(p) => <input {...p} className="input" inputMode="numeric" value={offer} onChange={(e) => setOffer(e.target.value.replace(/\D/g, ""))} />}
              </Field>
            )}
            <Field label={t("When can you collect?")} optional help={t("For example: Saturday morning.")} error={errors.pickupTime}>
              {(p) => <input {...p} className="input" maxLength={60} value={when} onChange={(e) => setWhen(e.target.value)} />}
            </Field>
            <Field label={t("Short message")} optional help={t("The seller reads this on the list of buyers.")} error={errors.message}>
              {(p) => <textarea {...p} className="input" rows={2} maxLength={300} value={message} onChange={(e) => setMessage(e.target.value)} />}
            </Field>
            <button type="submit" className="btn btn-accent w-full" disabled={pending} data-testid="send-interest">{t("Send")}</button>
          </form>
        </Sheet>
      )}
    </>
  );
}

export function ChatButton({ saleId, itemId, buyerId, label, loginHref, className = "btn btn-quiet" }: {
  saleId?: string; itemId?: string; buyerId?: string; label?: string; loginHref?: string | null; className?: string;
}) {
  const t = useT();
  const router = useRouter();
  const { pending, run } = useSubmit();
  return (
    <button type="button" className={className} disabled={pending}
      onClick={async () => {
        if (loginHref) return router.push(loginHref);
        const r = await run(() => api("conversations", "POST", { saleId, itemId, buyerId }));
        if (r) router.push(`/chats/${r.id}`);
      }}>
      <MessageCircle size={20} aria-hidden /> {label ?? t("Ask a question")}
    </button>
  );
}

export function ReportButton({ itemId, againstId, className = "btn btn-quiet", loginHref }: { itemId?: string; againstId?: string; className?: string; loginHref?: string | null }) {
  const { t, toast } = useApp();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [type, setType] = useState<string>("not_as_described");
  const [details, setDetails] = useState("");
  const { pending, errors, run } = useSubmit();
  return (
    <>
      <button type="button" className={className} onClick={() => (loginHref ? router.push(loginHref) : setOpen(true))}><Flag size={20} aria-hidden /> {t("Report")}</button>
      {open && (
        <Sheet title={t("Report a problem")} onClose={() => setOpen(false)}>
          <form className="space-y-3" onSubmit={async (e) => {
            e.preventDefault();
            const ok = await run(async () => {
              await api("reports", "POST", { itemId, againstId, type, details });
              return true;
            });
            if (!ok) return;
            setOpen(false);
            toast(t("Thank you. Our team will look at your report."));
          }}>
            <Field label={t("What happened?")} help={t("Choose the closest one.")}>
              {(p) => <select {...p} className="input" value={type} onChange={(e) => setType(e.target.value)}>{REPORT_TYPES.map((r) => <option key={r} value={r}>{t(REPORT_LABELS[r])}</option>)}</select>}
            </Field>
            <Field label={t("Details")} help={t("A few words are enough.")} error={errors.details}>
              {(p) => <textarea {...p} className="input" rows={3} maxLength={1000} value={details} onChange={(e) => setDetails(e.target.value)} />}
            </Field>
            <button type="submit" className="btn btn-accent w-full" disabled={pending}>{t("Send report")}</button>
          </form>
        </Sheet>
      )}
    </>
  );
}

export function BlockButton({ userId, blocked, className = "btn btn-quiet" }: { userId: string; blocked: boolean; className?: string }) {
  const t = useT();
  return blocked ? (
    <ActionButton path={`blocks/${userId}`} method="DELETE" success={t("Unblocked.")} className={className}><Ban size={20} aria-hidden /> {t("Unblock")}</ActionButton>
  ) : (
    <ActionButton path="blocks" body={{ userId }} success={t("Blocked.")} className={className}
      confirm={{ title: t("Block this person?"), body: t("You will not be able to message each other."), yes: t("Block"), danger: true }}>
      <Ban size={20} aria-hidden /> {t("Block")}
    </ActionButton>
  );
}

export function SafetyNote() {
  const t = useT();
  return (
    <p className="flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
      <ShieldAlert size={20} className="shrink-0" aria-hidden /> {t("Inspect the item before paying. Never send a deposit to someone you haven't met.")}
    </p>
  );
}

export type Contact = { name: string; phone: string; lat: number; lng: number; landmark: string; area: string };

export function ContactPanel({ contact, showPin }: { contact: Contact; showPin: boolean }) {
  const t = useT();
  return (
    <div className="space-y-3" data-testid="contact">
      <a href={`tel:${contact.phone}`} className="btn btn-quiet w-full" data-testid="phone">
        <Phone size={20} aria-hidden /> {contact.name}: {displayPhone(contact.phone)}
      </a>
      {showPin && (
        <>
          <p className="text-muted">{[contact.landmark, contact.area].filter(Boolean).join(", ")}</p>
          <MapView label={t("Pickup spot")} center={contact} pin={contact} zoom={16} className="h-48" />
          <div className="grid grid-cols-2 gap-2">
            <a className="btn btn-primary" target="_blank" rel="noopener noreferrer" data-testid="directions"
              href={`https://www.google.com/maps/dir/?api=1&destination=${contact.lat},${contact.lng}`}>
              <Navigation size={20} aria-hidden /> {t("Get directions")}
            </a>
            <a className="btn btn-quiet" target="_blank" rel="noopener noreferrer"
              href={`https://www.openstreetmap.org/?mlat=${contact.lat}&mlon=${contact.lng}#map=17/${contact.lat}/${contact.lng}`}>
              OpenStreetMap
            </a>
          </div>
        </>
      )}
    </div>
  );
}

export type PickupData = {
  reservationId: string; side: "buyer" | "seller"; amountKes: number; expiresAt: string;
  iCollected: boolean; theyCollected: boolean; paidCode: string | null; myPhone: string;
};

/** The last step: pay at pickup and both tap "Collected". */
export function PickupPanel({ pickup, itemId }: { pickup: PickupData; itemId: string }) {
  const { t, locale, toast } = useApp();
  const router = useRouter();
  const [method, setMethod] = useState<"cash" | "mpesa">(pickup.paidCode ? "mpesa" : "cash");
  const [code, setCode] = useState(pickup.paidCode ?? "");
  const [phone, setPhone] = useState(displayPhone(pickup.myPhone));
  const { pending, errors, run } = useSubmit();
  const until = new Date(pickup.expiresAt).toLocaleString(locale === "sw" ? "sw-KE" : "en-KE", { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Africa/Nairobi" });
  const free = pickup.amountKes === 0;

  return (
    <div className="space-y-3">
      <p className="font-semibold">{t("Reserved until {date}", { date: until })}</p>
      <SafetyNote />
      {!free && <p>{t("To pay: {price}", { price: formatKes(pickup.amountKes) })}</p>}
      {pickup.theyCollected && !pickup.iCollected && <p className="rounded-xl bg-teal-50 p-3 font-medium">{t("The other person tapped Collected. Please confirm.")}</p>}
      {pickup.iCollected ? (
        <p className="flex items-center gap-2 font-medium text-teal-700"><CheckCircle2 aria-hidden /> {t("You tapped Collected. Waiting for the other person.")}</p>
      ) : (
        <form className="space-y-3" onSubmit={async (e) => {
          e.preventDefault();
          const r = await run(() => api(`reservations/${pickup.reservationId}/collected`, "POST", free ? {} : { method, mpesaCode: method === "mpesa" ? code : "" }));
          if (!r) return;
          toast(r.done ? t("Pickup done. Please leave a rating.") : t("Noted. Waiting for the other person."));
          router.refresh();
        }}>
          {!free && (
            <div className="grid grid-cols-2 gap-2" role="group" aria-label={t("How was it paid?")}>
              <button type="button" className="chip justify-center" aria-pressed={method === "cash"} onClick={() => setMethod("cash")}><Banknote size={18} aria-hidden /> {t("Cash")}</button>
              <button type="button" className="chip justify-center" aria-pressed={method === "mpesa"} onClick={() => setMethod("mpesa")}><Smartphone size={18} aria-hidden /> M-Pesa</button>
            </div>
          )}
          {!free && method === "mpesa" && (
            <>
              {pickup.side === "buyer" && !pickup.paidCode && (
                <div className="card space-y-2 p-3">
                  <Field label={t("M-Pesa number")} help={t("You will get a prompt on this phone to enter your PIN.")} error={errors.phone}>
                    {(p) => <input {...p} className="input" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />}
                  </Field>
                  <button type="button" className="btn btn-quiet w-full" disabled={pending} onClick={async () => {
                    const r = await run(() => api(`reservations/${pickup.reservationId}/mpesa`, "POST", { phone }));
                    if (!r) return;
                    if (r.code) setCode(r.code);
                    toast(r.status === "paid" ? t("Payment received.") : t("Check your phone and enter your M-Pesa PIN."));
                    router.refresh();
                  }}>{t("Pay with M-Pesa")}</button>
                </div>
              )}
              <Field label={t("M-Pesa code")} help={t("The code in the M-Pesa SMS, for example QGH7XK2M9P.")} error={errors.mpesaCode}>
                {(p) => <input {...p} className="input uppercase" value={code} onChange={(e) => setCode(e.target.value.trim())} />}
              </Field>
            </>
          )}
          <button type="submit" className="btn btn-accent w-full text-lg" disabled={pending} data-testid="collected"><CheckCircle2 aria-hidden /> {t("Collected")}</button>
        </form>
      )}
      {pickup.side === "buyer" && (
        <ActionButton path={`items/${itemId}/interest`} method="DELETE" className="btn btn-quiet w-full" success={t("Reservation cancelled.")}
          confirm={{ title: t("Cancel your reservation?"), body: t("The seller can then choose someone else."), yes: t("Cancel reservation"), danger: true }}>
          {t("I can't collect it")}
        </ActionButton>
      )}
    </div>
  );
}

export function ReviewForm({ dealId, name }: { dealId: string; name: string }) {
  const { t, toast } = useApp();
  const router = useRouter();
  const [stars, setStars] = useState(0);
  const [comment, setComment] = useState("");
  const { pending, errors, run } = useSubmit();
  return (
    <form className="card space-y-2 p-4" data-testid="review-form" onSubmit={async (e) => {
      e.preventDefault();
      const ok = await run(async () => {
        await api(`deals/${dealId}/review`, "POST", { stars, comment });
        return true;
      });
      if (!ok) return;
      toast(t("Thank you for rating."));
      router.refresh();
    }}>
      <h3 className="font-semibold">{t("Rate {name}", { name })}</h3>
      <StarPicker value={stars} onChange={setStars} />
      {errors.stars && <p className="text-sm text-coral-700">{t(errors.stars)}</p>}
      <Field label={t("Comment")} optional help={t("Others see this on their profile.")}>
        {(p) => <input {...p} className="input" maxLength={200} value={comment} onChange={(e) => setComment(e.target.value)} />}
      </Field>
      <button type="submit" className="btn btn-primary" disabled={pending}>{t("Send rating")}</button>
    </form>
  );
}
