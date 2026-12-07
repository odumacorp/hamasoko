"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Check, CheckCheck, Headset, ImagePlus, Send, Smartphone } from "lucide-react";
import { api, upload } from "@/lib/client/api";
import { compressImage } from "@/lib/client/image";
import { useApp } from "./providers";
import { useSubmit } from "./ui";

type Message = { id: string; mine: boolean; body: string; imageUrl: string | null; channel: string; assisted: boolean; read: boolean; createdAt: string };

const QUICK = ["Is it still available?", "Can I come this evening?", "What's your last price?"];

export function ChatRoom({ id, isBuyer, canSend }: { id: string; isBuyer: boolean; canSend: boolean }) {
  const { t, locale, subscribe, refreshUnread, toast } = useApp();
  const [messages, setMessages] = useState<Message[] | null>(null);
  const [text, setText] = useState("");
  const [typing, setTyping] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const lastTyping = useRef(0);
  const typingTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const { pending, run } = useSubmit();

  const load = useCallback(async () => {
    try {
      const r = await api<{ messages: Message[] }>(`conversations/${id}/messages`);
      setMessages(r.messages);
      if (r.messages.some((m) => !m.mine && !m.read)) {
        await api(`conversations/${id}/read`, "POST");
        refreshUnread();
      }
    } catch {
      setMessages((m) => m ?? []);
    }
  }, [id, refreshUnread]);

  useEffect(() => {
    void load();
    return subscribe((e) => {
      if (e.conversationId && e.conversationId !== id) return;
      if (e.type === "typing") {
        setTyping(true);
        clearTimeout(typingTimer.current);
        typingTimer.current = setTimeout(() => setTyping(false), 3000);
      } else if (e.type !== "notification") {
        if (e.type === "message") setTyping(false);
        void load();
      }
    });
  }, [id, load, subscribe]);

  useEffect(() => {
    end.current?.scrollIntoView({ block: "nearest" });
  }, [messages?.length, typing]);

  async function send(body: { body?: string; imageUrl?: string }) {
    const ok = await run(async () => {
      await api(`conversations/${id}/messages`, "POST", body);
      return true;
    });
    if (ok) {
      if (body.body === text.trim()) setText("");
      await load();
    }
  }

  const time = (d: string) => new Date(d).toLocaleString(locale === "sw" ? "sw-KE" : "en-KE", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Africa/Nairobi" });

  return (
    <div className="flex flex-col gap-3">
      <div className="card flex h-[48dvh] min-h-64 flex-col gap-2 overflow-y-auto p-3" role="log" aria-label={t("Messages")} data-testid="messages">
        {messages === null && <><div className="skeleton h-10 w-2/3" /><div className="skeleton h-10 w-1/2 self-end" /></>}
        {messages?.length === 0 && <p className="m-auto text-center text-muted">{t("No messages yet. Say hello.")}</p>}
        {messages?.map((m) => (
          <div key={m.id} className={`max-w-[85%] rounded-2xl px-3 py-2 ${m.mine ? "self-end bg-teal-600 text-white" : "self-start bg-teal-50"}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {m.imageUrl && <a href={m.imageUrl} target="_blank" rel="noopener"><img src={m.imageUrl} alt={t("Photo in chat")} className="mb-1 max-h-52 rounded-xl" /></a>}
            {m.body && <p className="whitespace-pre-wrap break-words">{m.body}</p>}
            <p className={`mt-0.5 flex flex-wrap items-center justify-end gap-1 text-xs ${m.mine ? "text-teal-50" : "text-muted"}`}>
              {m.channel === "sms" && <><Smartphone size={12} aria-hidden /> SMS ·</>}
              {m.assisted && <><Headset size={12} aria-hidden /> {t("Sent with help from an Oduma agent")} ·</>}
              {time(m.createdAt)}
              {m.mine && (m.read ? <CheckCheck size={14} aria-label={t("Read")} /> : <Check size={14} aria-label={t("Sent")} />)}
            </p>
          </div>
        ))}
        {typing && <p className="text-sm text-muted" data-testid="typing">{t("Typing…")}</p>}
        <div ref={end} />
      </div>
      {canSend ? (
        <>
          {isBuyer && (
            <div className="flex gap-2 overflow-x-auto pb-1">
              {QUICK.map((q) => <button key={q} type="button" className="chip shrink-0 text-sm" disabled={pending} onClick={() => void send({ body: t(q) })}>{t(q)}</button>)}
            </div>
          )}
          <form className="flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); if (text.trim()) void send({ body: text.trim() }); }}>
            <input ref={file} type="file" accept="image/*" className="sr-only" tabIndex={-1} aria-hidden
              onChange={async (e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (!f) return;
                try {
                  const { url } = await upload("uploads", await compressImage(f));
                  await send({ imageUrl: url });
                } catch (err) {
                  toast(t((err as Error).message), "error");
                }
              }} />
            <button type="button" className="icon-btn border border-line bg-white" onClick={() => file.current?.click()} aria-label={t("Send a photo")}><ImagePlus aria-hidden /></button>
            <label className="flex-1">
              <span className="sr-only">{t("Message")}</span>
              <input className="input" name="message" aria-label={t("Write a message")} maxLength={1000} autoComplete="off" placeholder={t("Write a message")} value={text}
                onChange={(e) => {
                  setText(e.target.value);
                  if (Date.now() - lastTyping.current > 2000) {
                    lastTyping.current = Date.now();
                    api(`conversations/${id}/typing`, "POST").catch(() => {});
                  }
                }} />
            </label>
            <button type="submit" className="btn btn-accent" disabled={pending || !text.trim()}><Send size={20} aria-hidden /> <span className="max-sm:sr-only">{t("Send")}</span></button>
          </form>
        </>
      ) : (
        <p className="card p-3 text-center text-muted">{t("You cannot message this person.")} <Link href="/me" className="link">{t("Me")}</Link></p>
      )}
    </div>
  );
}
