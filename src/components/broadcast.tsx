"use client";
import { useState } from "react";
import { AREAS } from "@/lib/areas";
import { api } from "@/lib/client/api";
import { useApp } from "./providers";
import { Field, useSubmit } from "./ui";

export function Broadcast() {
  const { t, confirm, toast } = useApp();
  const [v, setV] = useState({ title: "", message: "", county: "", area: "" });
  const [result, setResult] = useState("");
  const { pending, errors, run } = useSubmit();
  return (
    <form className="space-y-3" noValidate onSubmit={async (e) => {
      e.preventDefault();
      if (!(await confirm({ title: t("Send this announcement?"), body: v.area || v.county || t("To everyone"), yes: t("Send") }))) return;
      const r = await run(() => api("admin/broadcast", "POST", v));
      if (!r) return;
      setResult(t("Sent to {n} people.", { n: r.sent }));
      toast(t("Announcement sent."));
      setV({ title: "", message: "", county: "", area: "" });
    }}>
      <Field label={t("Title")} help={t("A few words.")} error={errors.title}>{(p) => <input {...p} name="title" className="input" maxLength={60} value={v.title} onChange={(e) => setV({ ...v, title: e.target.value })} />}</Field>
      <Field label={t("Message")} help={t("Keep it short. Some people get it by SMS.")} error={errors.message}>{(p) => <textarea {...p} name="message" className="input" rows={3} maxLength={300} value={v.message} onChange={(e) => setV({ ...v, message: e.target.value })} />}</Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label={t("County")} help={t("Leave as everyone, or narrow it.")}>
          {(p) => <select {...p} name="county" className="input" value={v.county} onChange={(e) => setV({ ...v, county: e.target.value, area: "" })}><option value="">{t("Everyone")}</option>{Object.keys(AREAS).map((c) => <option key={c}>{c}</option>)}</select>}
        </Field>
        <Field label={t("Estate")} help={t("Optional.")}>
          {(p) => <select {...p} name="area" className="input" disabled={!v.county} value={v.area} onChange={(e) => setV({ ...v, area: e.target.value })}><option value="">{t("All estates")}</option>{Object.keys(AREAS[v.county] ?? {}).map((a) => <option key={a}>{a}</option>)}</select>}
        </Field>
      </div>
      <button type="submit" className="btn btn-primary" disabled={pending}>{t("Send")}</button>
      {result && <p role="status" className="rounded-xl bg-teal-50 p-3 font-medium" data-testid="form-result">{result}</p>}
    </form>
  );
}
