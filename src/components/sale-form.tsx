"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { AREAS, areaCentre } from "@/lib/areas";
import { PICKUP_SLOTS, DEFAULT_CENTER } from "@/lib/config";
import { api } from "@/lib/client/api";
import { useApp } from "./providers";
import { Check, Field, Progress, useSubmit } from "./ui";
import { MapView } from "./map";
import { UseMyLocation } from "./location";

const DRAFT = "hs_sale_draft";

const plusDays = (n: number) => new Date(Date.now() + (n * 24 + 3) * 3_600_000).toISOString().slice(0, 10);

type Values = {
  county: string; area: string; landmark: string; lat: number | null; lng: number | null;
  moveOutDate: string; lastPickupDate: string; pickupTimes: string[]; note: string; autoDrop: boolean;
};

export function SaleForm() {
  const { t } = useApp();
  const router = useRouter();
  const { pending, errors, setErrors, run } = useSubmit();
  const [v, setV] = useState<Values>({
    county: "Nairobi", area: "", landmark: "", lat: null, lng: null, moveOutDate: "", lastPickupDate: "",
    pickupTimes: ["weekends"], note: "", autoDrop: false,
  });
  const [centre, setCentre] = useState(DEFAULT_CENTER);
  const set = (patch: Partial<Values>) => setV((old) => ({ ...old, ...patch }));

  // What has been typed survives a dropped connection or a closed tab.
  useEffect(() => {
    const saved = localStorage.getItem(DRAFT);
    if (!saved) return;
    const parsed = JSON.parse(saved) as Values;
    setV(parsed);
    if (parsed.lat && parsed.lng) setCentre({ lat: parsed.lat, lng: parsed.lng });
  }, []);
  useEffect(() => {
    if (v.area || v.moveOutDate || v.note) localStorage.setItem(DRAFT, JSON.stringify(v));
  }, [v]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const missing: Record<string, string> = {};
    if (!v.area) missing.area = "Choose your area.";
    if (v.lat == null) missing.pin = "Tap the map to place your pin.";
    if (!v.moveOutDate) missing.moveOutDate = "Choose a date.";
    if (Object.keys(missing).length) {
      setErrors(missing);
      document.querySelector(`[data-field="${Object.keys(missing)[0]}"]`)?.scrollIntoView({ block: "center" });
      return;
    }
    const r = await run(() => api("sales", "POST", { ...v, lastPickupDate: v.lastPickupDate || v.moveOutDate }));
    if (!r) return;
    localStorage.removeItem(DRAFT);
    router.push(`/sell?sale=${r.id}`);
  }

  return (
    <form onSubmit={submit} className="mx-auto max-w-xl space-y-4" noValidate>
      <Progress step={1} total={3} label={t("Your move date and area")} />
      <div className="grid grid-cols-2 gap-3">
        <Field label={t("County")} help={t("Where you live now.")}>
          {(p) => (
            <select {...p} className="input" value={v.county} onChange={(e) => set({ county: e.target.value, area: "", lat: null, lng: null })}>
              {Object.keys(AREAS).map((c) => <option key={c}>{c}</option>)}
            </select>
          )}
        </Field>
        <div data-field="area">
          <Field label={t("Area or estate")} help={t("Buyers see this.")} error={errors.area}>
            {(p) => (
              <select {...p} className="input" value={v.area} onChange={(e) => {
                const c = areaCentre(v.county, e.target.value);
                set({ area: e.target.value, lat: null, lng: null });
                if (c) setCentre(c);
              }}>
                <option value="">{t("Choose")}</option>
                {Object.keys(AREAS[v.county]).map((a) => <option key={a}>{a}</option>)}
              </select>
            )}
          </Field>
        </div>
      </div>
      <div data-field="pin" className="space-y-2">
        <p className="font-medium">{t("Pickup pin")}</p>
        <MapView label={t("Tap the map to place your pin")} center={centre} zoom={14} className="h-56"
          pin={v.lat != null ? { lat: v.lat, lng: v.lng! } : undefined} onPick={(p) => { set({ lat: p.lat, lng: p.lng }); setErrors({}); }} />
        <UseMyLocation onFound={(p) => { set({ lat: p.lat, lng: p.lng }); setCentre(p); }} />
        <p className={`text-sm ${errors.pin ? "font-medium text-coral-700" : "text-muted"}`} data-testid="pin-help">
          {errors.pin ? t(errors.pin) : v.lat != null ? t("Pin placed. Only your chosen buyer sees the exact spot.") : t("Tap the map where buyers should come.")}
        </p>
      </div>
      <Field label={t("Landmark")} optional help={t("For example: near Yaya Centre.")} error={errors.landmark}>
        {(p) => <input {...p} className="input" maxLength={80} value={v.landmark} onChange={(e) => set({ landmark: e.target.value })} />}
      </Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <div data-field="moveOutDate">
          <Field label={t("Move-out date")} help={t("The day you leave.")} error={errors.moveOutDate}>
            {(p) => <input {...p} type="date" className="input" min={plusDays(0)} value={v.moveOutDate} onChange={(e) => set({ moveOutDate: e.target.value })} />}
          </Field>
        </div>
        <Field label={t("Last day for pickup")} optional help={t("Same as move-out if left empty.")} error={errors.lastPickupDate}>
          {(p) => <input {...p} type="date" className="input" min={plusDays(0)} value={v.lastPickupDate} onChange={(e) => set({ lastPickupDate: e.target.value })} />}
        </Field>
      </div>
      <fieldset>
        <legend className="font-medium">{t("Pickup times")}</legend>
        <div className="mt-1 flex flex-wrap gap-2">
          {Object.entries(PICKUP_SLOTS).map(([key, label]) => (
            <button key={key} type="button" className="chip" aria-pressed={v.pickupTimes.includes(key)}
              onClick={() => set({ pickupTimes: v.pickupTimes.includes(key) ? v.pickupTimes.filter((x) => x !== key) : [...v.pickupTimes, key] })}>
              {t(label)}
            </button>
          ))}
        </div>
        <p className="mt-1 text-sm text-muted">{t("Tap all that suit you.")}</p>
      </fieldset>
      <Field label={t("Note to buyers")} optional help={t("For example: Moving to Mombasa, everything must go.")} error={errors.note}>
        {(p) => <textarea {...p} className="input" rows={2} maxLength={200} value={v.note} onChange={(e) => set({ note: e.target.value })} />}
      </Field>
      <Check label={t("Lower my prices automatically as the move date gets closer")} help={t("10% off a week before, 20% off in the last 3 days.")} checked={v.autoDrop} onChange={(x) => set({ autoDrop: x })} />
      <button type="submit" className="btn btn-accent w-full text-lg" disabled={pending}>{t("Next: add items")} <ArrowRight aria-hidden /></button>
    </form>
  );
}
