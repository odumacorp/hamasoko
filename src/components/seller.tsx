"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarPlus, Gift, Package, TrendingDown, Trash2, XCircle, UserCheck, SkipForward } from "lucide-react";
import { api } from "@/lib/client/api";
import { formatKes } from "@/lib/domain/format";
import { useApp, useT } from "./providers";
import { ActionButton, Check, Field, Sheet, useSubmit } from "./ui";

export function PriceDrop({ itemId, priceKes }: { itemId: string; priceKes: number }) {
  const { t, toast, confirm } = useApp();
  const router = useRouter();
  const { pending, run } = useSubmit();
  return (
    <div className="flex gap-2" role="group" aria-label={t("Lower the price")}>
      {([10, 20] as const).map((percent) => (
        <button key={percent} type="button" className="btn btn-quiet" disabled={pending} aria-label={t("Lower price by {n}%", { n: percent })}
          onClick={async () => {
            if (!(await confirm({ title: t("Lower price by {n}%", { n: percent }), body: t("The price is {price} now.", { price: formatKes(priceKes) }), yes: t("Lower price") }))) return;
            const r = await run(() => api(`items/${itemId}/price`, "POST", { percent }));
            if (!r) return;
            toast(t("New price: {price}", { price: formatKes(r.priceKes) }));
            router.refresh();
          }}>
          <TrendingDown size={18} aria-hidden /> -{percent}%
        </button>
      ))}
    </div>
  );
}

export function RemoveItem({ itemId }: { itemId: string }) {
  const t = useT();
  return (
    <ActionButton path={`items/${itemId}`} method="DELETE" success={t("Item removed.")}
      confirm={{ title: t("Remove this item?"), body: t("Buyers will no longer see it."), yes: t("Remove"), danger: true }}>
      <Trash2 size={18} aria-hidden /> {t("Remove")}
    </ActionButton>
  );
}

export type SaleControlData = {
  id: string; moveOutDate: string; lastPickupDate: string; autoDrop: boolean; bundleEnabled: boolean;
  bundlePriceKes: number | null; closed: boolean; ended: boolean; itemCount: number; ownerConfirmed: boolean;
};

export function SaleControls({ sale }: { sale: SaleControlData }) {
  const { t, toast } = useApp();
  const router = useRouter();
  const [sheet, setSheet] = useState<"dates" | "bundle" | null>(null);
  const [autoDrop, setAutoDrop] = useState(sale.autoDrop);
  const [moveOut, setMoveOut] = useState(sale.moveOutDate);
  const [lastPickup, setLastPickup] = useState(sale.lastPickupDate);
  const [bundlePrice, setBundlePrice] = useState(sale.bundlePriceKes ? String(sale.bundlePriceKes) : "");
  const { pending, errors, run } = useSubmit();

  async function patch(body: Record<string, unknown>, message: string) {
    const ok = await run(async () => {
      await api(`sales/${sale.id}`, "PATCH", body);
      return true;
    });
    if (!ok) return;
    toast(message);
    setSheet(null);
    router.refresh();
  }

  return (
    <div className="space-y-2">
      {!sale.closed && !sale.ended && (
        <Check label={t("Lower my prices automatically as the move date gets closer")} checked={autoDrop} onChange={(v) => {
          // Tick straight away; a refusal from the server shows as a message.
          setAutoDrop(v);
          void patch({ autoDrop: v }, t("Changes saved."));
        }} />
      )}
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn btn-quiet" onClick={() => setSheet("dates")}><CalendarPlus size={18} aria-hidden /> {sale.ended ? t("Extend the sale") : t("Change dates")}</button>
        {!sale.closed && sale.itemCount > 1 && (
          <button type="button" className="btn btn-quiet" onClick={() => setSheet("bundle")}><Package size={18} aria-hidden /> {t("Sell everything as one bundle")}</button>
        )}
        {!sale.closed && (
          <>
            <ActionButton path={`sales/${sale.id}/free`} success={t("Remaining items are now free.")}
              confirm={{ title: t("Make the remaining items free?"), body: t("Their prices change to Free."), yes: t("Make free") }}>
              <Gift size={18} aria-hidden /> {t("Make remaining items free")}
            </ActionButton>
            <ActionButton path={`sales/${sale.id}/close`} success={t("Sale closed.")}
              confirm={{ title: t("Close this sale?"), body: t("Buyers will no longer see these items."), yes: t("Close sale"), danger: true }}>
              <XCircle size={18} aria-hidden /> {t("Close sale")}
            </ActionButton>
          </>
        )}
      </div>
      {sheet === "dates" && (
        <Sheet title={t("Change dates")} onClose={() => setSheet(null)}>
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); void patch({ moveOutDate: moveOut, lastPickupDate: lastPickup }, t("Dates updated.")); }}>
            <Field label={t("Move-out date")} help={t("The day you leave.")} error={errors.moveOutDate}>{(p) => <input {...p} type="date" className="input" required value={moveOut} onChange={(e) => setMoveOut(e.target.value)} />}</Field>
            <Field label={t("Last day for pickup")} help={t("Items are hidden after this day.")} error={errors.lastPickupDate}>{(p) => <input {...p} type="date" className="input" required value={lastPickup} onChange={(e) => setLastPickup(e.target.value)} />}</Field>
            <button type="submit" className="btn btn-primary w-full" disabled={pending}>{t("Save changes")}</button>
          </form>
        </Sheet>
      )}
      {sheet === "bundle" && (
        <Sheet title={t("Sell everything as one bundle")} onClose={() => setSheet(null)}>
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); void patch({ bundleEnabled: true, bundlePriceKes: Number(bundlePrice) || null }, t("Bundle saved.")); }}>
            <Field label={t("Bundle price (KES)")} help={t("One price for all the items together. Buyers can still buy items one by one.")} error={errors.bundlePriceKes}>
              {(p) => <input {...p} className="input" inputMode="numeric" value={bundlePrice} onChange={(e) => setBundlePrice(e.target.value.replace(/\D/g, ""))} />}
            </Field>
            <button type="submit" className="btn btn-primary w-full" disabled={pending}>{t("Save bundle")}</button>
            {sale.bundleEnabled && <button type="button" className="btn btn-quiet w-full" onClick={() => void patch({ bundleEnabled: false }, t("Bundle removed."))}>{t("Remove bundle")}</button>}
          </form>
        </Sheet>
      )}
    </div>
  );
}

export function ChooseButton({ itemId, interestId, name, hours }: { itemId: string; interestId: string; name: string; hours: number }) {
  const { t, toast, refreshUnread } = useApp();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [keep, setKeep] = useState(String(hours));
  const { pending, errors, run } = useSubmit();
  return (
    <>
      <button type="button" className="btn btn-accent" onClick={() => setOpen(true)} data-testid="choose"><UserCheck size={18} aria-hidden /> {t("Choose")}</button>
      {open && (
        <Sheet title={t("Choose {name}?", { name })} onClose={() => setOpen(false)}>
          <form className="space-y-3" onSubmit={async (e) => {
            e.preventDefault();
            const ok = await run(async () => {
              await api(`items/${itemId}/choose`, "POST", { interestId, hours: Number(keep) });
              return true;
            });
            if (!ok) return;
            setOpen(false);
            toast(t("Reserved. You can now see each other's phone number."));
            refreshUnread();
            router.refresh();
          }}>
            <p>{t("You will both see each other's phone number, and {name} will see your exact pickup spot.", { name })}</p>
            <Field label={t("Hold the item for (hours)")} help={t("After this, you can choose someone else.")} error={errors.hours}>
              {(p) => <input {...p} className="input" inputMode="numeric" value={keep} onChange={(e) => setKeep(e.target.value.replace(/\D/g, ""))} />}
            </Field>
            <button type="submit" className="btn btn-accent w-full" disabled={pending} data-testid="confirm-choose">{t("Choose {name}", { name })}</button>
          </form>
        </Sheet>
      )}
    </>
  );
}

export function NextBuyerButton({ itemId }: { itemId: string }) {
  const t = useT();
  return (
    <ActionButton path={`items/${itemId}/next`} className="btn btn-accent w-full" testId="next-buyer" success={t("Done.")}
      confirm={{ title: t("Move to the next buyer?"), body: t("The current reservation ends and the next person is told."), yes: t("Next buyer") }}>
      <SkipForward size={18} aria-hidden /> {t("Next buyer")}
    </ActionButton>
  );
}
