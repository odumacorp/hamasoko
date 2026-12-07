"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, ChevronDown, CloudOff, Plus } from "lucide-react";
import type { CategoryData } from "@/lib/types";
import { CONDITIONS, CONDITION_LABELS } from "@/lib/config";
import { guessCategory } from "@/lib/domain/categorize";
import { api, OfflineError } from "@/lib/client/api";
import { saveDraft } from "@/lib/client/drafts";
import { useApp } from "./providers";
import { Check, Field, Progress, useSubmit } from "./ui";
import { PhotoPicker, type PhotoState } from "./photo-picker";
import { CategoryIcon } from "./icons";
import { Matches } from "./matches";

export type ItemValues = {
  name: string; categoryId: string; condition: string; priceType: string; priceKes: string;
  size: string; brand: string; age: string; quantity: string; sellAsSet: boolean;
};
const EMPTY: ItemValues = { name: "", categoryId: "", condition: "good", priceType: "fixed", priceKes: "", size: "", brand: "", age: "", quantity: "1", sellAsSet: true };

export function ItemForm({ saleId, categories, limit, ownerConfirmed, edit }: {
  saleId: string; categories: CategoryData[]; limit: number; ownerConfirmed: boolean;
  edit?: { id: string; values: ItemValues; photos: { url: string; thumb: string; isCover: boolean }[]; isDraft: boolean };
}) {
  const { t, locale, toast, viewer } = useApp();
  const router = useRouter();
  const [v, setV] = useState<ItemValues>(edit?.values ?? EMPTY);
  const [photos, setPhotos] = useState<PhotoState[]>(
    edit?.photos.map((p) => ({ id: p.url, url: p.url, preview: p.thumb, progress: 1, isCover: p.isCover })) ?? [],
  );
  const [owns, setOwns] = useState(ownerConfirmed);
  const [picked, setPicked] = useState(!!edit);
  const [done, setDone] = useState<{ id?: string; status: string; name: string; count: number } | null>(null);
  const { pending, errors, setErrors, run } = useSubmit();
  const set = (patch: Partial<ItemValues>) => setV((old) => ({ ...old, ...patch }));
  const uploading = photos.some((p) => p.progress < 1);

  const suggested = categories.find((c) => c.slug === guessCategory(v.name))?.id;
  const categoryId = picked ? v.categoryId : (suggested ?? categories.find((c) => c.slug === "furniture")?.id ?? categories[0]?.id ?? "");

  async function save(draft: boolean) {
    const missing: Record<string, string> = {};
    if (!photos.length) missing.images = "Add a photo.";
    if (v.name.trim().length < 2) missing.name = "Give the item a name.";
    if (v.priceType !== "free" && !(Number(v.priceKes) >= 10)) missing.priceKes = "Enter a price, or choose Free.";
    if (!draft && !owns) missing.ownerConfirmed = "Tick the box to continue.";
    if (Object.keys(missing).length) {
      setErrors(missing);
      document.querySelector(`[data-field="${Object.keys(missing)[0]}"]`)?.scrollIntoView({ block: "center" });
      return;
    }
    const fields = {
      ...v, name: v.name.trim(), categoryId, priceKes: v.priceType === "free" ? 0 : Number(v.priceKes),
      quantity: Number(v.quantity) || 1, draft,
    };
    const result = await run(async () => {
      const key = crypto.randomUUID();
      try {
        if (!navigator.onLine || photos.some((p) => !p.url)) {
          if (edit) throw new OfflineError("You are offline. Check your connection and try again.");
          throw new OfflineError("");
        }
        const images = photos.map((p) => ({ url: p.url!, isCover: p.isCover }));
        if (owns && !ownerConfirmed) await api(`sales/${saleId}`, "PATCH", { ownerConfirmed: true });
        if (edit) {
          await api(`items/${edit.id}`, "PUT", { ...fields, images });
          return { edited: true as const };
        }
        const r = await api(`sales/${saleId}/items`, "POST", { ...fields, images, clientKey: key });
        return { id: r.ids[0] as string, status: r.status as string, count: r.ids.length as number };
      } catch (err) {
        if (!(err instanceof OfflineError) || edit) throw err;
        await saveDraft({ key, userId: viewer!.id, saleId, fields, photos: photos.map((p) => ({ url: p.url, blob: p.url ? undefined : p.blob, isCover: p.isCover })) });
        return { id: undefined, status: "offline", count: 1 };
      }
    });
    if (!result) return;
    if ("edited" in result) {
      toast(t("Changes saved."));
      router.push("/my-sale");
      return;
    }
    setDone({ ...result, name: fields.name });
    window.scrollTo({ top: 0 });
    router.refresh();
  }

  function another() {
    setV(EMPTY);
    setPhotos([]);
    setPicked(false);
    setDone(null);
    setOwns(true);
    window.scrollTo({ top: 0 });
  }

  if (done) {
    const message =
      done.status === "offline" ? t("Saved on your phone. It will be posted when you are back online.")
      : done.status === "draft" ? t("Saved as a draft. Post it when you are ready.")
      : done.status === "pending" ? t("Sent. It will show after a quick check by our team.")
      : t("Posted. Buyers can see it now.");
    return (
      <div className="mx-auto max-w-xl space-y-4" data-testid="item-done">
        <Progress step={3} total={3} label={t("Choose a buyer when people are interested")} />
        <div className="card flex flex-col items-center gap-2 p-5 text-center">
          {done.status === "offline" ? <CloudOff size={40} className="text-teal-600" aria-hidden /> : <CheckCircle2 size={40} className="text-teal-600" aria-hidden />}
          <h2>{done.name}</h2>
          <p>{message}</p>
          {done.count > 1 && <p className="text-muted">{t("{n} separate items were created.", { n: done.count })}</p>}
        </div>
        {done.id && done.status !== "draft" && <Matches itemId={done.id} />}
        <button type="button" className="btn btn-accent w-full text-lg" onClick={another}><Plus aria-hidden /> {t("Add another item")}</button>
        <Link href="/my-sale" className="btn btn-quiet w-full">{t("See my sale")}</Link>
      </div>
    );
  }

  return (
    <form className="mx-auto max-w-xl space-y-4" noValidate onSubmit={(e) => { e.preventDefault(); void save(false); }}>
      {!edit && <Progress step={2} total={3} label={t("Photo and price")} />}
      <PhotoPicker photos={photos} setPhotos={setPhotos} limit={limit} error={errors.images} />
      <div data-field="name">
        <Field label={t("Name of item")} help={t("For example: 3-seater sofa.")} error={errors.name}>
          {(p) => <input {...p} name="name" className="input" maxLength={70} value={v.name} onChange={(e) => set({ name: e.target.value })} />}
        </Field>
      </div>
      <div data-field="priceKes" className="space-y-2">
        <div className="grid grid-cols-3 gap-2" role="group" aria-label={t("Price")}>
          {[["fixed", "Fixed price"], ["offers", "Open to offers"], ["free", "Free, just collect it"]].map(([key, label]) => (
            <button key={key} type="button" className="chip justify-center text-center text-sm" aria-pressed={v.priceType === key} onClick={() => set({ priceType: key })}>{t(label)}</button>
          ))}
        </div>
        {v.priceType !== "free" && (
          <Field label={t("Price (KES)")} help={t("What you would like to get.")} error={errors.priceKes}>
            {(p) => <input {...p} name="price" className="input text-lg" inputMode="numeric" value={v.priceKes} onChange={(e) => set({ priceKes: e.target.value.replace(/\D/g, "").slice(0, 8) })} />}
          </Field>
        )}
      </div>
      <fieldset>
        <legend className="font-medium">{t("Category")}</legend>
        <div className="mt-1 flex gap-2 overflow-x-auto pb-1">
          {categories.map((c) => (
            <button key={c.id} type="button" aria-pressed={categoryId === c.id} onClick={() => { setPicked(true); set({ categoryId: c.id }); }}
              className={`flex w-24 shrink-0 flex-col items-center gap-1 rounded-xl border-2 p-2 text-center text-xs font-semibold ${categoryId === c.id ? "border-teal-600" : "border-transparent"}`} style={{ background: c.tint }}>
              <CategoryIcon name={c.icon} /> {locale === "sw" ? c.nameSw : c.name}
            </button>
          ))}
        </div>
        <p className="text-sm text-muted">{t("We pick one from the name. Tap to change it.")}</p>
      </fieldset>
      <fieldset>
        <legend className="font-medium">{t("Condition")}</legend>
        <div className="mt-1 flex flex-wrap gap-2">
          {CONDITIONS.map((c) => <button key={c} type="button" className="chip" aria-pressed={v.condition === c} onClick={() => set({ condition: c })}>{t(CONDITION_LABELS[c])}</button>)}
        </div>
        <p className="text-sm text-muted">{t("Be honest. It saves wasted trips.")}</p>
      </fieldset>
      <details className="card px-4">
        <summary className="flex min-h-14 cursor-pointer items-center justify-between font-medium">{t("More details")} <ChevronDown aria-hidden /></summary>
        <div className="space-y-3 pb-4">
          <Field label={t("Size or dimensions")} optional help={t("For example: 5 x 6 feet.")}>{(p) => <input {...p} className="input" maxLength={60} value={v.size} onChange={(e) => set({ size: e.target.value })} />}</Field>
          <Field label={t("Brand")} optional help={t("If it has one.")}>{(p) => <input {...p} className="input" maxLength={40} value={v.brand} onChange={(e) => set({ brand: e.target.value })} />}</Field>
          <Field label={t("Age")} optional help={t("For example: 2 years.")}>{(p) => <input {...p} className="input" maxLength={40} value={v.age} onChange={(e) => set({ age: e.target.value })} />}</Field>
          <Field label={t("Quantity")} help={t("For example: 4 chairs.")} error={errors.quantity}>
            {(p) => <input {...p} className="input" inputMode="numeric" value={v.quantity} onChange={(e) => set({ quantity: e.target.value.replace(/\D/g, "").slice(0, 2) })} />}
          </Field>
          {Number(v.quantity) > 1 && !edit && (
            <div className="flex gap-2" role="group" aria-label={t("Sell as a set or one by one")}>
              <button type="button" className="chip" aria-pressed={v.sellAsSet} onClick={() => set({ sellAsSet: true })}>{t("Sell as a set")}</button>
              <button type="button" className="chip" aria-pressed={!v.sellAsSet} onClick={() => set({ sellAsSet: false })}>{t("One by one")}</button>
            </div>
          )}
        </div>
      </details>
      {!ownerConfirmed && (
        <div data-field="ownerConfirmed">
          <Check name="owner" label={t("These items are mine. They are not the landlord's fittings.")} checked={owns} onChange={setOwns} help={errors.ownerConfirmed && t(errors.ownerConfirmed)} />
        </div>
      )}
      <button type="submit" className="btn btn-accent w-full text-lg" disabled={pending || uploading} data-testid="post-item">
        {uploading ? t("Uploading photos…") : edit ? t("Save changes") : t("Post item")}
      </button>
      {(!edit || edit.isDraft) && (
        <button type="button" className="btn btn-quiet w-full" disabled={pending || uploading} onClick={() => void save(true)}>{t("Save as draft")}</button>
      )}
    </form>
  );
}
