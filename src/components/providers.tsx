"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { CheckCircle2, AlertCircle, WifiOff } from "lucide-react";
import { format, type Vars } from "@/lib/i18n";
import { api, track } from "@/lib/client/api";
import { syncDrafts } from "@/lib/client/drafts";

export type Viewer = { id: string; name: string; role: string; helping: boolean } | null;
export type LiveEvent = { type: "message" | "typing" | "read" | "notification"; conversationId?: string };

type ConfirmOptions = { title: string; body?: string; yes?: string; danger?: boolean };

type App = {
  t: (key: string, vars?: Vars) => string;
  locale: string;
  viewer: Viewer;
  demo: boolean;
  toast: (message: string, kind?: "ok" | "error") => void;
  confirm: (o: ConfirmOptions) => Promise<boolean>;
  unread: { messages: number; notifications: number };
  refreshUnread: () => void;
  subscribe: (fn: (e: LiveEvent) => void) => () => void;
};

const Ctx = createContext<App | null>(null);
export const useApp = () => useContext(Ctx)!;
export const useT = () => useApp().t;

export const NAV_STACK = "hs_stack";

export function Providers({ children, dict, locale, viewer, demo }: {
  children: React.ReactNode; dict: Record<string, string>; locale: string; viewer: Viewer; demo: boolean;
}) {
  const t = useCallback((key: string, vars?: Vars) => format(dict[key] ?? key, vars), [dict]);
  const [toasts, setToasts] = useState<{ id: number; message: string; kind: string }[]>([]);
  const [ask, setAsk] = useState<(ConfirmOptions & { done: (v: boolean) => void }) | null>(null);
  const [unread, setUnread] = useState({ messages: 0, notifications: 0 });
  const [online, setOnline] = useState(true);
  const listeners = useRef(new Set<(e: LiveEvent) => void>());
  const pathname = usePathname();
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const viewerId = viewer?.id;

  const toast = useCallback((message: string, kind: "ok" | "error" = "ok") => {
    const id = Date.now() + Math.random();
    setToasts((list) => [...list.slice(-2), { id, message, kind }]);
    setTimeout(() => setToasts((list) => list.filter((x) => x.id !== id)), 4000);
  }, []);

  const confirm = useCallback((o: ConfirmOptions) => new Promise<boolean>((done) => setAsk({ ...o, done })), []);
  const answer = (v: boolean) => {
    ask?.done(v);
    setAsk(null);
  };
  useEffect(() => {
    if (ask && !dialog.current?.open) dialog.current?.showModal();
  }, [ask]);

  const refreshUnread = useCallback(() => {
    if (!viewerId) return setUnread({ messages: 0, notifications: 0 });
    api("unread").then(setUnread).catch(() => {});
  }, [viewerId]);

  const subscribe = useCallback((fn: (e: LiveEvent) => void) => {
    listeners.current.add(fn);
    return () => void listeners.current.delete(fn);
  }, []);

  // Live updates over Server-Sent Events, with polling if the stream drops.
  useEffect(() => {
    if (!viewerId) return;
    let poll: ReturnType<typeof setInterval> | undefined;
    const emit = (e: LiveEvent) => {
      listeners.current.forEach((fn) => fn(e));
      if (e.type !== "typing") refreshUnread();
    };
    const startPolling = () => {
      poll ??= setInterval(() => emit({ type: "message" }), 8000);
    };
    let source: EventSource | undefined;
    if ("EventSource" in window) {
      source = new EventSource("/api/stream");
      source.onmessage = (m) => emit(JSON.parse(m.data));
      source.onerror = startPolling;
      source.onopen = () => {
        clearInterval(poll);
        poll = undefined;
      };
    } else startPolling();
    return () => {
      source?.close();
      clearInterval(poll);
    };
  }, [viewerId, refreshUnread]);

  useEffect(() => {
    // Remember where we have been so the Back button knows if there is history.
    const stack: string[] = JSON.parse(sessionStorage.getItem(NAV_STACK) ?? "[]");
    if (stack[stack.length - 2] === pathname) stack.pop();
    else if (stack[stack.length - 1] !== pathname) stack.push(pathname);
    sessionStorage.setItem(NAV_STACK, JSON.stringify(stack.slice(-30)));
    track("page_view", { path: pathname });
    refreshUnread();
  }, [pathname, refreshUnread]);

  useEffect(() => {
    const sync = async () => {
      setOnline(navigator.onLine);
      if (navigator.onLine && viewerId) {
        const n = await syncDrafts(viewerId).catch(() => 0);
        if (n) {
          toast(t("Your saved items have been posted."));
          router.refresh();
        }
      }
    };
    void sync();
    window.addEventListener("online", sync);
    window.addEventListener("offline", sync);
    return () => {
      window.removeEventListener("online", sync);
      window.removeEventListener("offline", sync);
    };
  }, [viewerId, toast, t, router]);

  useEffect(() => {
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production")
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    // Pages are usable only after this point; tests wait for it too.
    document.documentElement.dataset.ready = "true";
  }, []);

  const value = useMemo(
    () => ({ t, locale, viewer, demo, toast, confirm, unread, refreshUnread, subscribe }),
    [t, locale, viewer, demo, toast, confirm, unread, refreshUnread, subscribe],
  );

  return (
    <Ctx.Provider value={value}>
      {!online && (
        <div role="status" className="flex items-center justify-center gap-2 bg-ink px-4 py-2 text-sm text-white">
          <WifiOff size={18} aria-hidden /> {t("You are offline. What you add is saved and sent later.")}
        </div>
      )}
      {children}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-24 z-[1200] flex flex-col items-center gap-2 px-4 md:bottom-6">
        {toasts.map((x) => (
          <div key={x.id} role={x.kind === "error" ? "alert" : "status"} data-testid="toast"
            className={`flex max-w-md items-center gap-2 rounded-card px-4 py-3 text-white shadow-soft ${x.kind === "error" ? "bg-coral-700" : "bg-teal-700"}`}>
            {x.kind === "error" ? <AlertCircle size={20} aria-hidden /> : <CheckCircle2 size={20} aria-hidden />}
            {x.message}
          </div>
        ))}
      </div>
      {ask && (
        <dialog ref={dialog} onCancel={() => answer(false)} className="w-[min(92vw,26rem)] rounded-card p-6 shadow-soft backdrop:bg-ink/50">
          <h2 className="text-lg font-semibold">{ask.title}</h2>
          {ask.body && <p className="mt-2 text-muted">{ask.body}</p>}
          <div className="mt-6 flex justify-end gap-3">
            <button type="button" className="btn btn-quiet" onClick={() => answer(false)}>{t("Cancel")}</button>
            <button type="button" className={`btn ${ask.danger ? "btn-accent" : "btn-primary"}`} onClick={() => answer(true)}>
              {ask.yes ?? t("Yes")}
            </button>
          </div>
        </dialog>
      )}
    </Ctx.Provider>
  );
}
