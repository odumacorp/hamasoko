"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import type { CategoryData } from "@/lib/types";
import { AREAS } from "@/lib/areas";
import { DISTANCES } from "@/lib/config";
import { api } from "@/lib/client/api";
import { useApp } from "./providers";
import { Field, Progress, useSubmit } from "./ui";

export function WantedForm({ categories, county, area }: { categories: CategoryData[]; county: string; area: string }) {
  const { t, locale, toast } = useApp();
  const router = useRouter();
  const [v, setV] = useState({ title: "", categoryId: "", maxPriceKes: "", county, area, radiusKm: 5, neededBy: "" });
  const set = (p: Partial<typeof v>) => setV((o) => ({ ...o, ...p }));
  const { pending, errors, run } = useSubmit();
  return (
    <form className="space-y-3" noValidate onSubmit={async (e) => {
      e.preventDefault();
      const r = await run(() => api("looking-for", "POST", { ...v, maxPriceKes: v.maxPriceKes ? Number(v.maxPriceKes) : null }));
      if (!r) return;
      toast(t("Posted. We will tell you when something matches."));
      router.push(`/looking-for/${r.id}`);
    }}>
      <Progress step={1} total={1} label={t("Say what you need")} />
      <Field label={t("What are you looking for?")} help={t("For example: 3-seater sofa.")} error={errors.title}>
        {(p) => <input {...p} name="title" className="input" maxLength={70} value={v.title} onChange={(e) => set({ title: e.target.value })} />}
      </Field>
      <Field label={t("Category")} optional help={t("Helps us match you with sellers.")}>
        {(p) => (
          <select {...p} className="input" value={v.categoryId} onChange={(e) => set({ categoryId: e.target.value })}>
            <option value="">{t("Any category")}</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{locale === "sw" ? c.nameSw : c.name}</option>)}
          </select>
        )}
      </Field>
      <Field label={t("Highest price (KES)")} optional help={t("The most you want to pay.")} error={errors.maxPriceKes}>
        {(p) => <input {...p} name="max" className="input" inputMode="numeric" value={v.maxPriceKes} onChange={(e) => set({ maxPriceKes: e.target.value.replace(/\D/g, "") })} />}
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label={t("County")} help={t("Where you want to collect.")}>
          {(p) => <select {...p} className="input" value={v.county} onChange={(e) => set({ county: e.target.value, area: "" })}>{Object.keys(AREAS).map((c) => <option key={c}>{c}</option>)}</select>}
        </Field>
        <Field label={t("Area or estate")} help={t("We search around it.")} error={errors.area}>
          {(p) => (
            <select {...p} className="input" value={v.area} onChange={(e) => set({ area: e.target.value })}>
              <option value="">{t("Choose")}</option>
              {Object.keys(AREAS[v.county]).map((a) => <option key={a}>{a}</option>)}
            </select>
          )}
        </Field>
      </div>
      <Field label={t("How far can you go?")} help={t("Distance from that area.")}>
        {(p) => <select {...p} className="input" value={v.radiusKm} onChange={(e) => set({ radiusKm: Number(e.target.value) })}>{DISTANCES.map((d) => <option key={d} value={d}>{t("Within {n} km", { n: d })}</option>)}</select>}
      </Field>
      <Field label={t("Needed by")} optional help={t("Leave empty if there is no rush.")} error={errors.neededBy}>
        {(p) => <input {...p} type="date" className="input" value={v.neededBy} onChange={(e) => set({ neededBy: e.target.value })} />}
      </Field>
      <button type="submit" className="btn btn-accent w-full text-lg" disabled={pending}>{t("Post")}</button>
    </form>
  );
}
