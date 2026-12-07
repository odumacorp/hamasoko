"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/client/api";
import { useApp } from "./providers";
import { Check, Field, useSubmit } from "./ui";

export type FieldSpec = {
  name: string; label: string; help?: string; type?: "text" | "textarea" | "number" | "select" | "checkbox" | "color" | "password" | "tel";
  options?: [string, string][]; value?: string | number | boolean;
};

/** One form component for the admin panel's many small forms. */
export function AdminForm({ path, method = "POST", fields, extra, submit, success, reset, then, onResult }: {
  path: string; method?: string; fields: FieldSpec[]; extra?: Record<string, unknown>; submit: string; success?: string;
  reset?: boolean; then?: string; onResult?: "password" | "sent" | "delivered";
}) {
  const { t, toast } = useApp();
  const router = useRouter();
  const initial = () => Object.fromEntries(fields.map((f) => [f.name, f.value ?? (f.type === "checkbox" ? false : f.type === "select" ? (f.options?.[0]?.[0] ?? "") : "")]));
  const [v, setV] = useState<Record<string, any>>(initial);
  const [result, setResult] = useState("");
  const { pending, errors, run } = useSubmit();
  const set = (name: string, value: unknown) => setV((o) => ({ ...o, [name]: value }));
  return (
    <form className="space-y-3" noValidate onSubmit={async (e) => {
      e.preventDefault();
      const r = await run(() => api(path, method, { ...v, ...extra }));
      if (!r) return;
      toast(t(success ?? "Saved."));
      if (onResult === "password") setResult(t("Temporary password: {password}. Share it safely.", { password: r.password }));
      if (onResult === "sent") setResult(t("Sent to {n} people.", { n: r.sent }));
      if (onResult === "delivered") setResult(r.delivered ? t("Added to the conversation.") : t("No conversation to add it to."));
      if (reset) setV(initial());
      if (then) router.push(then.replace(":id", r.id));
      else router.refresh();
    }}>
      {fields.map((f) =>
        f.type === "checkbox" ? (
          <Check key={f.name} name={f.name} label={t(f.label)} help={f.help && t(f.help)} checked={!!v[f.name]} onChange={(x) => set(f.name, x)} />
        ) : (
          <Field key={f.name} label={t(f.label)} help={f.help && t(f.help)} error={errors[f.name]}>
            {(p) =>
              f.type === "textarea" ? <textarea {...p} name={f.name} className="input" rows={3} value={v[f.name]} onChange={(e) => set(f.name, e.target.value)} />
              : f.type === "select" ? (
                <select {...p} name={f.name} className="input" value={v[f.name]} onChange={(e) => set(f.name, e.target.value)}>
                  {f.options!.map(([value, label]) => <option key={value} value={value}>{t(label)}</option>)}
                </select>
              ) : <input {...p} name={f.name} type={f.type ?? "text"} className="input" value={v[f.name]} onChange={(e) => set(f.name, e.target.value)} />
            }
          </Field>
        ),
      )}
      <button type="submit" className="btn btn-primary" disabled={pending}>{t(submit)}</button>
      {result && <p role="status" className="rounded-xl bg-teal-50 p-3 font-medium" data-testid="form-result">{result}</p>}
    </form>
  );
}

export function ResetPassword({ userId }: { userId: string }) {
  const { t, confirm } = useApp();
  const [password, setPassword] = useState("");
  const { pending, run } = useSubmit();
  return (
    <>
      <button type="button" className="btn btn-quiet" disabled={pending} onClick={async () => {
        if (!(await confirm({ title: t("Reset this password?"), body: t("They are signed out everywhere."), yes: t("Reset password"), danger: true }))) return;
        const r = await run(() => api(`admin/users/${userId}/password`, "POST"));
        if (r) setPassword(r.password);
      }}>{t("Reset password")}</button>
      {password && <p role="status" className="w-full rounded-xl bg-teal-50 p-3 font-medium">{t("Temporary password: {password}. Share it safely.", { password })}</p>}
    </>
  );
}

export type Pending = { id: string; title: string; line: string; thumb?: string | null; href: string };

export function ApprovalQueue({ items, users }: { items: Pending[]; users: Pending[] }) {
  const { t, toast } = useApp();
  const router = useRouter();
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [reason, setReason] = useState("");
  const { pending, errors, run } = useSubmit();

  async function act(action: "approve" | "reject" | "changes", ids?: { itemIds?: string[]; userIds?: string[] }) {
    const body = ids ?? { itemIds: items.filter((i) => picked.has(i.id)).map((i) => i.id), userIds: users.filter((u) => picked.has(u.id)).map((u) => u.id) };
    const ok = await run(async () => { await api("admin/moderate", "POST", { action, reason, ...body }); return true; });
    if (!ok) return;
    toast(t("Done."));
    setPicked(new Set());
    setReason("");
    router.refresh();
  }
  const all = [...items, ...users];
  const toggle = (id: string) => setPicked((s) => { const n = new Set(s); if (!n.delete(id)) n.add(id); return n; });

  const list = (rows: Pending[], key: "itemIds" | "userIds") => rows.map((r) => (
    <li key={r.id} className="card flex flex-wrap items-center gap-3 p-3" data-testid="pending">
      <label className="flex h-12 w-12 cursor-pointer items-center justify-center">
        <input type="checkbox" className="h-6 w-6 accent-teal-600" checked={picked.has(r.id)} onChange={() => toggle(r.id)} aria-label={t("Select {name}", { name: r.title })} />
      </label>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {r.thumb && <img src={r.thumb} alt="" width={56} height={56} className="h-14 w-14 rounded-xl object-cover" />}
      <span className="min-w-0 flex-1">
        <a href={r.href} className="tap-link">{r.title}</a>
        <span className="block text-sm text-muted">{r.line}</span>
      </span>
      <span className="flex gap-2">
        <button type="button" className="btn btn-primary" disabled={pending} onClick={() => void act("approve", { [key]: [r.id] })}>{t("Approve")}</button>
        <button type="button" className="btn btn-quiet" disabled={pending} onClick={() => void act("reject", { [key]: [r.id] })}>{t("Reject")}</button>
        {key === "itemIds" && <button type="button" className="btn btn-quiet" disabled={pending} onClick={() => void act("changes", { itemIds: [r.id] })}>{t("Request changes")}</button>}
      </span>
    </li>
  ));

  return (
    <div className="space-y-4">
      <Field label={t("Reason")} help={t("Needed when you reject or ask for changes. The person sees it.")} error={errors.reason}>
        {(p) => <input {...p} name="reason" className="input" value={reason} onChange={(e) => setReason(e.target.value)} />}
      </Field>
      {all.length > 0 && (
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn btn-quiet" onClick={() => setPicked(picked.size === all.length ? new Set() : new Set(all.map((x) => x.id)))}>
            {picked.size === all.length ? t("Select none") : t("Select all")}
          </button>
          <button type="button" className="btn btn-primary" disabled={pending || !picked.size} onClick={() => void act("approve")}>{t("Approve selected")} ({picked.size})</button>
          <button type="button" className="btn btn-quiet" disabled={pending || !picked.size} onClick={() => void act("reject")}>{t("Reject selected")}</button>
        </div>
      )}
      <h2>{t("New items")} ({items.length})</h2>
      <ul className="space-y-2">{list(items, "itemIds")}</ul>
      {!items.length && <p className="text-muted">{t("Nothing waiting.")}</p>}
      <h2>{t("New users")} ({users.length})</h2>
      <ul className="space-y-2">{list(users, "userIds")}</ul>
      {!users.length && <p className="text-muted">{t("Nothing waiting.")}</p>}
    </div>
  );
}
