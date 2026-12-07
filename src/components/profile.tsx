"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Camera, LogOut } from "lucide-react";
import { AREAS } from "@/lib/areas";
import { api, upload } from "@/lib/client/api";
import { compressImage } from "@/lib/client/image";
import { useApp } from "./providers";
import { Check, Field, useSubmit } from "./ui";
import { Avatar } from "./cards";

export type ProfileData = {
  firstName: string; lastName: string; photoUrl: string | null; homeArea: string; largeText: boolean;
  notifyApp: boolean; notifySms: boolean; notifyPush: boolean; chatBySms: boolean;
};

const keyBytes = (base64: string) =>
  Uint8Array.from(atob((base64 + "=".repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

export function ProfileForms({ profile, pushKey }: { profile: ProfileData; pushKey: string }) {
  const { t, locale, toast, viewer } = useApp();
  const router = useRouter();
  const [p, setP] = useState(profile);
  const countyOf = (a: string) => Object.keys(AREAS).find((c) => a in AREAS[c]) ?? "Nairobi";
  const [county, setCounty] = useState(countyOf(profile.homeArea));
  const [pw, setPw] = useState({ current: "", next: "" });
  const file = useRef<HTMLInputElement>(null);
  const details = useSubmit();
  const password = useSubmit();
  const readOnly = !!viewer?.helping;

  async function save(body: Record<string, unknown>, message = t("Changes saved.")) {
    const ok = await details.run(async () => {
      await api("me", "PATCH", body);
      return true;
    });
    if (ok) {
      toast(message);
      router.refresh();
    }
    return !!ok;
  }

  async function togglePush(on: boolean) {
    if (on) {
      if (!("serviceWorker" in navigator) || !("PushManager" in window) || !pushKey)
        return toast(t("Browser alerts are not available on this device."), "error");
      if ((await Notification.requestPermission()) !== "granted") return toast(t("Allow notifications in your browser first."), "error");
      try {
        const reg = await navigator.serviceWorker.register("/sw.js");
        await navigator.serviceWorker.ready;
        const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(pushKey) });
        await api("push", "POST", sub.toJSON());
      } catch {
        return toast(t("Browser alerts are not available on this device."), "error");
      }
      setP({ ...p, notifyPush: true });
      toast(t("Changes saved."));
    } else if (await save({ notifyPush: false })) setP({ ...p, notifyPush: false });
  }

  async function channel(key: "notifyApp" | "notifySms" | "chatBySms", value: boolean) {
    setP({ ...p, [key]: value });
    if (!(await save({ [key]: value }))) setP(p);
  }

  async function prefs(body: { locale?: string; largeText?: boolean }) {
    await api("prefs", "POST", body);
    router.refresh();
    if (body.largeText !== undefined) {
      setP({ ...p, largeText: body.largeText });
      document.documentElement.dataset.text = body.largeText ? "large" : "normal";
    }
  }

  return (
    <div className="space-y-6">
      <section className="card space-y-3 p-4">
        <h2>{t("Language and text")}</h2>
        <div className="flex gap-2" role="group" aria-label={t("Language")}>
          <button type="button" className="chip" aria-pressed={locale === "en"} onClick={() => void prefs({ locale: "en" })}>English</button>
          <button type="button" className="chip" aria-pressed={locale === "sw"} onClick={() => void prefs({ locale: "sw" })}>Kiswahili</button>
        </div>
        <Check label={t("Large text")} help={t("Makes everything easier to read.")} checked={p.largeText} onChange={(v) => void prefs({ largeText: v })} />
      </section>

      {!readOnly && (
        <>
          <form className="card space-y-3 p-4" onSubmit={(e) => { e.preventDefault(); void save({ firstName: p.firstName, lastName: p.lastName, ...(p.homeArea ? { county, area: p.homeArea } : {}) }); }}>
            <h2>{t("My details")}</h2>
            <div className="flex items-center gap-3">
              <Avatar name={p.firstName} photo={p.photoUrl} size={64} />
              <input ref={file} type="file" accept="image/*" className="sr-only" tabIndex={-1} aria-hidden
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  try {
                    const { url } = await upload("me/photo", await compressImage(f));
                    setP({ ...p, photoUrl: url });
                    router.refresh();
                  } catch (err) {
                    toast(t((err as Error).message), "error");
                  }
                }} />
              <button type="button" className="btn btn-quiet" onClick={() => file.current?.click()}><Camera size={18} aria-hidden /> {t("Change photo")}</button>
            </div>
            <Field label={t("First name")} help={t("Others see your first name only.")} error={details.errors.firstName}>
              {(a) => <input {...a} className="input" value={p.firstName} onChange={(e) => setP({ ...p, firstName: e.target.value })} />}
            </Field>
            <Field label={t("Last name")} optional help={t("Only our team sees this.")}>
              {(a) => <input {...a} className="input" value={p.lastName} onChange={(e) => setP({ ...p, lastName: e.target.value })} />}
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label={t("County")} help={t("Where you live.")}>
                {(a) => <select {...a} className="input" value={county} onChange={(e) => { setCounty(e.target.value); setP({ ...p, homeArea: "" }); }}>{Object.keys(AREAS).map((c) => <option key={c}>{c}</option>)}</select>}
              </Field>
              <Field label={t("Area or estate")} help={t("Used to show distances.")}>
                {(a) => <select {...a} className="input" value={p.homeArea} onChange={(e) => setP({ ...p, homeArea: e.target.value })}><option value="">{t("Choose")}</option>{Object.keys(AREAS[county]).map((x) => <option key={x}>{x}</option>)}</select>}
              </Field>
            </div>
            <button type="submit" className="btn btn-primary" disabled={details.pending}>{t("Save changes")}</button>
          </form>

          <section className="card space-y-1 p-4">
            <h2>{t("How we tell you things")}</h2>
            <Check label={t("In the app")} help={t("The bell at the top.")} checked={p.notifyApp} onChange={(v) => void channel("notifyApp", v)} />
            <Check label={t("By SMS")} help={t("Short texts to your phone.")} checked={p.notifySms} onChange={(v) => void channel("notifySms", v)} />
            <Check label={t("Browser alerts")} help={t("Pop-up alerts, even when the app is closed.")} checked={p.notifyPush} onChange={(v) => void togglePush(v)} />
            <Check label={t("Chat by SMS")} help={t("Get messages as SMS and reply by SMS. Numbers stay hidden.")} checked={p.chatBySms} onChange={(v) => void channel("chatBySms", v)} />
          </section>

          <form className="card space-y-3 p-4" onSubmit={async (e) => {
            e.preventDefault();
            const ok = await password.run(async () => { await api("me/password", "POST", pw); return true; });
            if (ok) { setPw({ current: "", next: "" }); toast(t("Password changed.")); }
          }}>
            <h2>{t("Change password")}</h2>
            <Field label={t("Current password")} help={t("The one you use now.")} error={password.errors.current}>
              {(a) => <input {...a} type="password" autoComplete="current-password" className="input" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} />}
            </Field>
            <Field label={t("New password")} help={t("At least 8 characters.")} error={password.errors.next}>
              {(a) => <input {...a} type="password" autoComplete="new-password" className="input" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} />}
            </Field>
            <button type="submit" className="btn btn-quiet" disabled={password.pending}>{t("Change password")}</button>
          </form>
        </>
      )}
    </div>
  );
}

export function SignOut() {
  const { t } = useApp();
  return (
    <button type="button" className="btn btn-quiet w-full" onClick={async () => {
      await api("auth/signout", "POST");
      sessionStorage.clear();
      // Pages saved for offline use belong to the person signing out.
      if ("caches" in window) await caches.delete("hs-pages-v1");
      window.location.assign("/");
    }}><LogOut size={18} aria-hidden /> {t("Sign out")}</button>
  );
}
