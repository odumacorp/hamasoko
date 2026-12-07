"use client";
import { useEffect, useState } from "react";
import { BellRing, Check, Users } from "lucide-react";
import { api } from "@/lib/client/api";
import { formatKes } from "@/lib/domain/format";
import { formatDistance } from "@/lib/domain/geo";
import { useApp } from "./providers";
import { useSubmit } from "./ui";

type Post = { id: string; name: string; title: string; maxPriceKes: number | null; area: string; km: number; nudged: boolean };

/** People nearby who are looking for what was just posted. */
export function Matches({ itemId }: { itemId: string }) {
  const { t, toast } = useApp();
  const [posts, setPosts] = useState<Post[]>([]);
  const { pending, run } = useSubmit();
  useEffect(() => {
    api<{ posts: Post[] }>(`items/${itemId}/wanted`).then((r) => setPosts(r.posts)).catch(() => {});
  }, [itemId]);
  if (!posts.length) return null;
  return (
    <section className="card space-y-3 border-teal-600 p-4" data-testid="matches">
      <h2 className="flex items-center gap-2"><Users aria-hidden /> {posts.length === 1 ? t("1 person near you is looking for this") : t("{n} people near you are looking for this", { n: posts.length })}</h2>
      {posts.map((p) => (
        <div key={p.id} className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
          <p>
            <span className="font-semibold">{p.name}</span>: {p.title}
            <span className="block text-sm text-muted">
              {p.maxPriceKes != null && `${t("Up to {price}", { price: formatKes(p.maxPriceKes) })} · `}{p.area} · {formatDistance(p.km)}
            </span>
          </p>
          <button type="button" className="btn btn-primary" disabled={pending || p.nudged}
            onClick={async () => {
              const ok = await run(async () => {
                await api(`items/${itemId}/nudge`, "POST", { lookingForId: p.id });
                return true;
              });
              if (!ok) return;
              setPosts((list) => list.map((x) => (x.id === p.id ? { ...x, nudged: true } : x)));
              toast(t("We will let them know."));
            }}>
            {p.nudged ? <><Check size={18} aria-hidden /> {t("Told")}</> : <><BellRing size={18} aria-hidden /> {t("Let them know")}</>}
          </button>
        </div>
      ))}
    </section>
  );
}
