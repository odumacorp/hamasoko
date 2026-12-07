"use client";
import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { X, Loader2, Star } from "lucide-react";
import { api, ApiError } from "@/lib/client/api";
import { useApp, useT } from "./providers";

/** Runs a request, keeps field errors and shows what went wrong. */
export function useSubmit() {
  const { toast, t } = useApp();
  const [pending, setPending] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  async function run<T>(fn: () => Promise<T>): Promise<T | undefined> {
    setPending(true);
    setErrors({});
    try {
      return await fn();
    } catch (err) {
      if (err instanceof ApiError) setErrors(err.fields);
      toast(t((err as Error).message || "Something went wrong on our side. Please try again."), "error");
      return undefined;
    } finally {
      setPending(false);
    }
  }
  return { pending, errors, setErrors, run };
}

/** A button that calls the server, with optional "are you sure?" first. */
export function ActionButton({ path, method = "POST", body, confirm, success, then, reload, className = "btn btn-quiet", children, testId }: {
  path: string; method?: string; body?: unknown; confirm?: { title: string; body?: string; yes?: string; danger?: boolean };
  success?: string; then?: string; reload?: boolean; className?: string; children: React.ReactNode; testId?: string;
}) {
  const app = useApp();
  const router = useRouter();
  const { pending, run } = useSubmit();
  return (
    <button type="button" className={className} disabled={pending} data-testid={testId}
      onClick={async () => {
        if (confirm && !(await app.confirm(confirm))) return;
        const ok = await run(async () => {
          await api(path, method, body);
          return true;
        });
        if (!ok) return;
        if (success) app.toast(success);
        app.refreshUnread();
        // A change of who is signed in needs the whole page again, header and banner included.
        if (then && reload) window.location.assign(then);
        else if (then) router.push(then);
        else router.refresh();
      }}>
      {pending && <Loader2 size={18} className="animate-spin" aria-hidden />}
      {children}
    </button>
  );
}

export function Field({ label, help, error, children, optional }: {
  label: string; help?: string; error?: string; optional?: boolean;
  children: (props: { id: string; "aria-describedby": string; "aria-invalid": boolean }) => React.ReactNode;
}) {
  const id = useId();
  const t = useT();
  return (
    <div className="space-y-1">
      <label htmlFor={id} className="block font-medium">
        {label} {optional && <span className="font-normal text-muted">({t("optional")})</span>}
      </label>
      {children({ id, "aria-describedby": `${id}-help`, "aria-invalid": !!error })}
      <p id={`${id}-help`} className={`text-sm ${error ? "font-medium text-coral-700" : "text-muted"}`}>
        {error ? t(error) : help}
      </p>
    </div>
  );
}

export function Check({ label, help, checked, onChange, name }: {
  label: string; help?: string; checked: boolean; onChange: (v: boolean) => void; name?: string;
}) {
  return (
    <label className="flex min-h-12 cursor-pointer items-start gap-3 py-2">
      <input type="checkbox" name={name} className="mt-1 h-6 w-6 shrink-0 accent-teal-600" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span>
        <span className="font-medium">{label}</span>
        {help && <span className="block text-sm text-muted">{help}</span>}
      </span>
    </label>
  );
}

/** A panel that slides up on phones and centres on larger screens. */
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const t = useT();
  useEffect(() => {
    if (!ref.current?.open) ref.current?.showModal();
  }, []);
  return (
    <dialog ref={ref} aria-label={title}
      onCancel={(e) => { e.preventDefault(); onClose(); }}
      onClick={(e) => e.target === e.currentTarget && onClose()}
      className="m-0 mt-auto max-h-[92dvh] w-full max-w-none overflow-y-auto rounded-t-card p-0 shadow-soft backdrop:bg-ink/50 sm:m-auto sm:max-w-lg sm:rounded-card">
      <div className="p-5">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="text-xl font-semibold">{title}</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label={t("Close")}><X aria-hidden /></button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

export function Progress({ step, total, label }: { step: number; total: number; label: string }) {
  return (
    <div className="mb-5">
      <div className="mb-1 flex justify-between text-sm text-muted"><span>{label}</span><span>{step} / {total}</span></div>
      <div role="progressbar" aria-label={label} aria-valuemin={1} aria-valuemax={total} aria-valuenow={step} className="h-2 rounded-full bg-teal-100">
        <div className="h-2 rounded-full bg-teal-600 transition-all" style={{ width: `${(step / total) * 100}%` }} />
      </div>
    </div>
  );
}

export function Tabs<T extends string>({ tabs, value, onChange, label }: {
  tabs: { id: T; label: string; icon?: React.ReactNode }[]; value: T; onChange: (v: T) => void; label: string;
}) {
  return (
    <div role="tablist" aria-label={label} className="flex gap-1 overflow-x-auto rounded-card bg-teal-50 p-1">
      {tabs.map((x) => (
        <button key={x.id} type="button" role="tab" aria-selected={value === x.id} onClick={() => onChange(x.id)}
          className={`flex min-h-12 flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-xl px-3 font-medium ${value === x.id ? "bg-white text-teal-700 shadow-soft" : "text-muted"}`}>
          {x.icon}{x.label}
        </button>
      ))}
    </div>
  );
}

export function StarPicker({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  const t = useT();
  return (
    <div role="radiogroup" aria-label={t("Rating")} className="flex">
      {[1, 2, 3, 4, 5].map((n) => (
        <button key={n} type="button" role="radio" aria-checked={value === n} aria-label={t("{n} stars", { n })} className="icon-btn" onClick={() => onChange(n)}>
          <Star size={30} aria-hidden className={n <= value ? "fill-amber-400 text-amber-500" : "text-muted"} />
        </button>
      ))}
    </div>
  );
}

export function LinkButton({ href, children, className = "btn btn-primary" }: { href: string; children: React.ReactNode; className?: string }) {
  return <Link href={href} className={className}>{children}</Link>;
}
