"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, X, Images } from "lucide-react";
import { useT } from "./providers";

type Photo = { url: string; thumb: string };

export function Gallery({ photos, name }: { photos: Photo[]; name: string }) {
  const t = useT();
  const [open, setOpen] = useState<number | null>(null);
  const show = (i: number) => {
    // The extra history entry lets the phone's Back button close the viewer.
    window.history.pushState({ lightbox: true }, "");
    setOpen(i);
  };
  const alt = (i: number) => `${name}, ${t("photo {n}", { n: i + 1 })}`;
  return (
    <div className="space-y-2">
      <button type="button" className="relative block w-full overflow-hidden rounded-card" onClick={() => show(0)} data-testid="open-lightbox" aria-label={t("Open photos")}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={photos[0]?.url} alt={alt(0)} width={900} height={700} className="max-h-[60vh] w-full bg-teal-50 object-cover" style={{ aspectRatio: "9 / 7" }} />
        <span className="badge absolute bottom-3 right-3 bg-ink/80 text-sm text-white"><Images size={16} aria-hidden /> {photos.length}</span>
      </button>
      {photos.length > 1 && (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {photos.map((p, i) => (
            <button key={p.url} type="button" onClick={() => show(i)} className="shrink-0 overflow-hidden rounded-xl" aria-label={alt(i)}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.thumb} alt="" loading="lazy" width={72} height={72} className="h-[72px] w-[72px] object-cover" />
            </button>
          ))}
        </div>
      )}
      {open !== null && <Lightbox photos={photos} start={open} alt={alt} onClosed={() => setOpen(null)} />}
    </div>
  );
}

function Lightbox({ photos, start, alt, onClosed }: { photos: Photo[]; start: number; alt: (i: number) => string; onClosed: () => void }) {
  const t = useT();
  const [index, setIndex] = useState(start);
  const [zoom, setZoom] = useState({ scale: 1, x: 0, y: 0 });
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef({ x: 0, y: 0, baseX: 0, baseY: 0, distance: 0, scale: 1, pinched: false, lastTap: 0 });
  const root = useRef<HTMLDialogElement>(null);

  const close = useCallback(() => window.history.back(), []);
  const go = useCallback(
    (step: number) => {
      setZoom({ scale: 1, x: 0, y: 0 });
      setIndex((i) => (i + step + photos.length) % photos.length);
    },
    [photos.length],
  );

  useEffect(() => {
    if (!root.current?.open) root.current?.showModal();
    const key = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
    };
    window.addEventListener("keydown", key);
    window.addEventListener("popstate", onClosed);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", key);
      window.removeEventListener("popstate", onClosed);
      document.body.style.overflow = "";
    };
  }, [go, onClosed]);

  useEffect(() => {
    root.current?.querySelector('[aria-current="true"]')?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [index]);

  const spread = () => {
    const [a, b] = [...pointers.current.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  };

  function down(e: React.PointerEvent) {
    e.currentTarget.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const g = gesture.current;
    if (pointers.current.size === 2) Object.assign(g, { distance: spread(), scale: zoom.scale, pinched: true });
    else Object.assign(g, { x: e.clientX, y: e.clientY, baseX: zoom.x, baseY: zoom.y, pinched: false });
  }
  function move(e: React.PointerEvent) {
    if (!pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const g = gesture.current;
    if (pointers.current.size === 2) {
      const scale = Math.min(4, Math.max(1, (g.scale * spread()) / g.distance));
      setZoom((z) => ({ scale, x: scale === 1 ? 0 : z.x, y: scale === 1 ? 0 : z.y }));
    } else if (zoom.scale > 1) setZoom({ scale: zoom.scale, x: g.baseX + e.clientX - g.x, y: g.baseY + e.clientY - g.y });
  }
  function up(e: React.PointerEvent) {
    if (!pointers.current.delete(e.pointerId) || pointers.current.size) return;
    const g = gesture.current;
    if (g.pinched) return;
    const dx = e.clientX - g.x;
    const dy = e.clientY - g.y;
    if (zoom.scale === 1 && Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) return go(dx < 0 ? 1 : -1);
    if (Math.abs(dx) < 10 && Math.abs(dy) < 10) {
      if (Date.now() - g.lastTap < 320) {
        setZoom(zoom.scale > 1 ? { scale: 1, x: 0, y: 0 } : { scale: 2.5, x: 0, y: 0 });
        g.lastTap = 0;
      } else g.lastTap = Date.now();
    }
  }

  return (
    <dialog ref={root} data-testid="lightbox" aria-label={t("Photos")}
      onCancel={(e) => { e.preventDefault(); close(); }}
      className="m-0 flex h-[100dvh] max-h-none w-screen max-w-none flex-col bg-black p-0 text-white">
      <div className="flex items-center justify-between p-2">
        <span className="px-2 font-semibold" data-testid="counter" aria-live="polite">{index + 1} / {photos.length}</span>
        <button type="button" className="icon-btn hover:bg-white/10" onClick={close} aria-label={t("Close")}><X aria-hidden /></button>
      </div>
      <div className="relative min-h-0 flex-1 touch-none select-none overflow-hidden" data-testid="stage"
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={(e) => pointers.current.delete(e.pointerId)}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={photos[index].url} alt={alt(index)} draggable={false} data-scale={zoom.scale}
          className="h-full w-full object-contain" style={{ transform: `translate(${zoom.x}px, ${zoom.y}px) scale(${zoom.scale})` }} />
      </div>
      {photos.length > 1 && (
        <>
          <button type="button" className="icon-btn absolute left-2 top-1/2 bg-black/60" onClick={() => go(-1)} aria-label={t("Previous photo")}><ChevronLeft aria-hidden /></button>
          <button type="button" className="icon-btn absolute right-2 top-1/2 bg-black/60" onClick={() => go(1)} aria-label={t("Next photo")}><ChevronRight aria-hidden /></button>
        </>
      )}
      <div className="flex shrink-0 gap-2 overflow-x-auto p-2">
        {photos.map((p, i) => (
          <button key={p.url} type="button" aria-label={alt(i)} aria-current={i === index}
            onClick={() => go(i - index)} className={`shrink-0 rounded-lg border-2 ${i === index ? "border-white" : "border-transparent opacity-60"}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={p.thumb} alt="" width={56} height={56} className="h-14 w-14 rounded-md object-cover" />
          </button>
        ))}
      </div>
    </dialog>
  );
}
