"use client";
import { useRef, useState } from "react";
import { Camera, ChevronLeft, ChevronRight, GripVertical, ImagePlus, Star, Trash2 } from "lucide-react";
import { upload, OfflineError } from "@/lib/client/api";
import { compressImage } from "@/lib/client/image";
import { useApp } from "./providers";

export type PhotoState = { id: string; preview: string; url?: string; blob?: Blob; progress: number; isCover: boolean };

/** Keeps exactly the covers the seller picked, filling up to two from the front. */
export function withCovers(photos: PhotoState[]): PhotoState[] {
  const picked = photos.filter((p) => p.isCover).slice(0, 2);
  const extra = photos.filter((p) => !picked.includes(p)).slice(0, 2 - picked.length);
  const set = new Set([...picked, ...extra].map((p) => p.id));
  return photos.map((p) => ({ ...p, isCover: set.has(p.id) }));
}

export function PhotoPicker({ photos, setPhotos, limit, error }: {
  photos: PhotoState[]; setPhotos: React.Dispatch<React.SetStateAction<PhotoState[]>>; limit: number; error?: string;
}) {
  const { t, toast } = useApp();
  const camera = useRef<HTMLInputElement>(null);
  const library = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState<string | null>(null);
  const patch = (id: string, p: Partial<PhotoState>) => setPhotos((list) => list.map((x) => (x.id === id ? { ...x, ...p } : x)));

  async function add(files: FileList | null) {
    if (!files?.length) return;
    const room = limit - photos.length;
    if (files.length > room) toast(t("You can add up to {n} photos.", { n: limit }), "error");
    const chosen = [...files].slice(0, Math.max(0, room));
    const entries = chosen.map((file) => ({ file, id: crypto.randomUUID(), preview: URL.createObjectURL(file) }));
    setPhotos((list) => withCovers([...list, ...entries.map((e) => ({ id: e.id, preview: e.preview, progress: 0, isCover: false }))]));
    for (const e of entries) {
      const blob = await compressImage(e.file);
      patch(e.id, { blob, progress: 0.05 });
      try {
        const { url } = await upload("uploads", blob, (p) => patch(e.id, { progress: Math.max(0.05, p * 0.95) }));
        patch(e.id, { url, progress: 1 });
      } catch (err) {
        if (err instanceof OfflineError) patch(e.id, { progress: 1 });
        else {
          toast(t((err as Error).message), "error");
          setPhotos((list) => withCovers(list.filter((x) => x.id !== e.id)));
        }
      }
    }
  }

  const move = (id: string, to: number) =>
    setPhotos((list) => {
      const from = list.findIndex((p) => p.id === id);
      if (from < 0 || to < 0 || to >= list.length || from === to) return list;
      const next = [...list];
      next.splice(to, 0, ...next.splice(from, 1));
      return next;
    });

  function toggleCover(id: string) {
    setPhotos((list) => {
      const target = list.find((p) => p.id === id)!;
      if (target.isCover) return list.map((p) => (p.id === id ? { ...p, isCover: false } : p));
      // Choosing a third cover replaces the older of the two.
      const covers = list.filter((p) => p.isCover);
      const drop = covers.length >= 2 ? covers[0].id : null;
      return list.map((p) => (p.id === id ? { ...p, isCover: true } : p.id === drop ? { ...p, isCover: false } : p));
    });
  }

  return (
    <div data-field="images" className="space-y-2">
      <p className="font-medium">{t("Photos")} <span className="font-normal text-muted">({photos.length}/{limit})</span></p>
      <input ref={camera} type="file" accept="image/*" capture="environment" className="sr-only" tabIndex={-1} aria-hidden data-testid="camera-input"
        onChange={(e) => { void add(e.target.files); e.target.value = ""; }} />
      <input ref={library} type="file" accept="image/*" multiple className="sr-only" tabIndex={-1} aria-hidden data-testid="photo-input"
        onChange={(e) => { void add(e.target.files); e.target.value = ""; }} />
      {photos.length < limit && (
        <div className="grid grid-cols-2 gap-2">
          <button type="button" className="btn btn-primary" onClick={() => camera.current?.click()}><Camera aria-hidden /> {t("Take a photo")}</button>
          <button type="button" className="btn btn-quiet" onClick={() => library.current?.click()}><ImagePlus aria-hidden /> {t("From my phone")}</button>
        </div>
      )}
      {photos.length > 0 && (
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {photos.map((p, i) => (
            <li key={p.id} data-photo={i} data-testid="photo" className={`card overflow-hidden ${dragging === p.id ? "ring-4 ring-teal-400" : ""} ${p.isCover ? "border-2 border-teal-600" : ""}`}>
              <div className="relative">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.preview} alt={t("photo {n}", { n: i + 1 })} className="aspect-square w-full object-cover" draggable={false} />
                {p.isCover && <span className="badge absolute left-1 top-1 bg-teal-700 text-white">{t("Cover")}</span>}
                <span className="icon-btn absolute right-1 top-1 cursor-grab touch-none bg-white/90" title={t("Drag to reorder")} data-testid="drag"
                  onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); setDragging(p.id); }}
                  onPointerMove={(e) => {
                    if (dragging !== p.id) return;
                    const over = document.elementFromPoint(e.clientX, e.clientY)?.closest("[data-photo]");
                    if (over) move(p.id, Number(over.getAttribute("data-photo")));
                  }}
                  onPointerUp={() => setDragging(null)} onPointerCancel={() => setDragging(null)}>
                  <GripVertical aria-hidden />
                </span>
                {p.progress < 1 && (
                  <progress className="absolute inset-x-1 bottom-1 h-3 w-[calc(100%-0.5rem)]" max={1} value={p.progress} aria-label={t("Uploading")} />
                )}
              </div>
              <div className="flex justify-between">
                <button type="button" className="icon-btn" onClick={() => move(p.id, i - 1)} disabled={i === 0} aria-label={t("Move earlier")}><ChevronLeft size={20} aria-hidden /></button>
                <button type="button" className="icon-btn" onClick={() => toggleCover(p.id)} aria-pressed={p.isCover} aria-label={t("Use as cover")}>
                  <Star size={20} aria-hidden className={p.isCover ? "fill-teal-600 text-teal-600" : ""} />
                </button>
                <button type="button" className="icon-btn" onClick={() => setPhotos((l) => withCovers(l.filter((x) => x.id !== p.id)))} aria-label={t("Remove photo")}><Trash2 size={20} aria-hidden /></button>
                <button type="button" className="icon-btn" onClick={() => move(p.id, i + 1)} disabled={i === photos.length - 1} aria-label={t("Move later")}><ChevronRight size={20} aria-hidden /></button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <p className={`text-sm ${error ? "font-medium text-coral-700" : "text-muted"}`}>
        {error ? t(error) : t("The first two photos are the covers. Tap a star to pick others, or drag to reorder.")}
      </p>
    </div>
  );
}
