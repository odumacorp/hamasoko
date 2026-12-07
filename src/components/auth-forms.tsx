"use client";
import { useState } from "react";
import Link from "next/link";
import { UserRound } from "lucide-react";
import { api } from "@/lib/client/api";
import { DEMO_ACCOUNTS } from "@/lib/demo";
import { useApp } from "./providers";
import { Field, Progress, useSubmit } from "./ui";

/** Only paths inside this site are followed after signing in. */
export const safeNext = (next: string | undefined, fallback: string) => (next && /^\/(?![/\\])/.test(next) ? next : fallback);

const go = (to: string) => {
  sessionStorage.removeItem("hs_stack");
  window.location.assign(to);
};

function CodeStep({ phone, purpose, password, setPassword, onDone }: {
  phone: string; purpose: "signup" | "reset"; password?: string; setPassword?: (v: string) => void; onDone: () => void;
}) {
  const { t, toast, demo } = useApp();
  const [code, setCode] = useState("");
  const { pending, errors, run } = useSubmit();
  return (
    <form className="space-y-3" noValidate onSubmit={async (e) => {
      e.preventDefault();
      const ok = await run(async () => {
        await api(purpose === "signup" ? "auth/verify" : "auth/reset", "POST", { phone, code, password });
        return true;
      });
      if (ok) onDone();
    }}>
      <Progress step={2} total={2} label={t("Enter the code")} />
      <p>{t("We sent a 6-number code by SMS to {phone}.", { phone })}</p>
      {demo && <p className="rounded-xl bg-teal-50 p-3 font-medium">{t("Demo code: {code}", { code: "123456" })}</p>}
      <Field label={t("Code")} help={t("It expires in 10 minutes.")} error={errors.code}>
        {(p) => <input {...p} name="code" className="input text-center text-2xl tracking-[0.5em]" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} />}
      </Field>
      {setPassword && (
        <Field label={t("New password")} help={t("At least 8 characters.")} error={errors.password}>
          {(p) => <input {...p} type="password" autoComplete="new-password" className="input" value={password} onChange={(e) => setPassword(e.target.value)} />}
        </Field>
      )}
      <button type="submit" className="btn btn-accent w-full" disabled={pending}>{t("Confirm")}</button>
      <button type="button" className="btn btn-quiet w-full" onClick={async () => {
        const ok = await run(async () => { await api("auth/resend", "POST", { phone, purpose }); return true; });
        if (ok) toast(t("A new code has been sent."));
      }}>{t("Send the code again")}</button>
    </form>
  );
}

export function SignUp({ next }: { next?: string }) {
  const { t } = useApp();
  const [v, setV] = useState({ firstName: "", lastName: "", phone: "", password: "" });
  const [phone, setPhone] = useState("");
  const { pending, errors, run } = useSubmit();
  const field = (key: keyof typeof v, label: string, help: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <Field label={label} help={help} error={errors[key]}>
      {(p) => <input {...p} {...props} name={key} className="input" value={v[key]} onChange={(e) => setV({ ...v, [key]: e.target.value })} />}
    </Field>
  );
  if (phone) return <CodeStep phone={phone} purpose="signup" onDone={() => go(safeNext(next, "/home"))} />;
  return (
    <form className="space-y-3" noValidate onSubmit={async (e) => {
      e.preventDefault();
      const r = await run(() => api("auth/signup", "POST", v));
      if (r) setPhone(r.phone);
    }}>
      <Progress step={1} total={2} label={t("Your details")} />
      {field("firstName", t("First name"), t("Others see your first name only."), { autoComplete: "given-name" })}
      {field("lastName", t("Last name"), t("Only our team sees this."), { autoComplete: "family-name" })}
      {field("phone", t("Phone number"), t("For example: 0712 345 678."), { type: "tel", inputMode: "tel", autoComplete: "tel" })}
      {field("password", t("Password"), t("At least 8 characters."), { type: "password", autoComplete: "new-password" })}
      <button type="submit" className="btn btn-accent w-full" disabled={pending}>{t("Create account")}</button>
      <p className="text-sm text-muted">{t("By joining you agree to our")} <Link href="/terms" className="link">{t("Terms")}</Link> · <Link href="/privacy" className="link">{t("Privacy policy")}</Link></p>
      <Link href={`/signin${next ? `?next=${encodeURIComponent(next)}` : ""}`} className="btn btn-quiet w-full">{t("I already have an account")}</Link>
    </form>
  );
}

export function SignIn({ next }: { next?: string }) {
  const { t, demo } = useApp();
  const [id, setId] = useState("");
  const [password, setPassword] = useState("");
  const [verify, setVerify] = useState("");
  const { pending, errors, run } = useSubmit();
  const arrive = (admin: boolean) => go(safeNext(next, admin ? "/admin" : "/home"));
  if (verify) return <CodeStep phone={verify} purpose="signup" onDone={() => arrive(false)} />;
  return (
    <div className="space-y-5">
      <form className="space-y-3" noValidate onSubmit={async (e) => {
        e.preventDefault();
        const r = await run(() => api("auth/signin", "POST", { id, password }));
        if (!r) return;
        if (r.verify) setVerify(r.verify);
        else arrive(r.admin);
      }}>
        <Field label={t("Phone number or email")} help={t("For example: 0712 345 678.")} error={errors.id}>
          {(p) => <input {...p} name="id" className="input" autoComplete="username" value={id} onChange={(e) => setId(e.target.value)} />}
        </Field>
        <Field label={t("Password")} help={t("The one you chose when you joined.")} error={errors.password}>
          {(p) => <input {...p} name="password" type="password" className="input" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />}
        </Field>
        <button type="submit" className="btn btn-primary w-full" disabled={pending}>{t("Sign in")}</button>
        <div className="flex flex-wrap justify-between gap-2">
          <Link href="/forgot" className="tap-link">{t("Forgot password?")}</Link>
          <Link href={`/signup${next ? `?next=${encodeURIComponent(next)}` : ""}`} className="tap-link">{t("Create account")}</Link>
        </div>
      </form>
      {demo && (
        <section className="card space-y-2 p-4">
          <h2>{t("Try as…")}</h2>
          <p className="text-sm text-muted">{t("Demo accounts. One tap signs you in.")}</p>
          <div className="grid gap-2 sm:grid-cols-2">
            {DEMO_ACCOUNTS.map((a) => (
              <button key={a.key} type="button" className="btn btn-quiet justify-start text-left" disabled={pending} data-testid={`demo-${a.key}`}
                onClick={async () => {
                  const r = await run(() => api("auth/demo", "POST", { key: a.key }));
                  if (r) arrive(r.admin);
                }}>
                <UserRound size={20} className="shrink-0 text-teal-700" aria-hidden />
                <span><span className="block">{a.name}</span><span className="block text-xs font-normal text-muted">{t(a.about)}</span></span>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

export function Forgot() {
  const { t } = useApp();
  const [phone, setPhone] = useState("");
  const [sent, setSent] = useState(false);
  const [password, setPassword] = useState("");
  const { pending, errors, run } = useSubmit();
  if (sent) return <CodeStep phone={phone} purpose="reset" password={password} setPassword={setPassword} onDone={() => go("/home")} />;
  return (
    <form className="space-y-3" noValidate onSubmit={async (e) => {
      e.preventDefault();
      const ok = await run(async () => { await api("auth/forgot", "POST", { phone }); return true; });
      if (ok) setSent(true);
    }}>
      <Progress step={1} total={2} label={t("Your phone number")} />
      <Field label={t("Phone number")} help={t("We will send a code to it.")} error={errors.phone}>
        {(p) => <input {...p} name="phone" type="tel" className="input" value={phone} onChange={(e) => setPhone(e.target.value)} />}
      </Field>
      <button type="submit" className="btn btn-primary w-full" disabled={pending}>{t("Send code")}</button>
    </form>
  );
}
