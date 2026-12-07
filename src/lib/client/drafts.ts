"use client";
import { api, upload, OfflineError } from "./api";
import { compressImage } from "./image";

/** Items written while offline, kept on the phone until they can be posted. */
export type OfflineDraft = {
  key: string;
  userId: string;
  saleId: string;
  fields: Record<string, unknown>;
  photos: { url?: string; blob?: Blob; isCover: boolean }[];
};

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open("hamasoko", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("drafts", { keyPath: "key" });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  return new Promise((resolve, reject) => {
    const req = fn(db.transaction("drafts", mode).objectStore("drafts"));
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export const saveDraft = (d: OfflineDraft) => run("readwrite", (s) => s.put(d));
export const removeDraft = (key: string) => run("readwrite", (s) => s.delete(key));
export const listDrafts = async (userId: string) =>
  ((await run("readonly", (s) => s.getAll())) as OfflineDraft[]).filter((d) => d.userId === userId);

let syncing = false;

/** Posts waiting drafts. Returns how many were sent. */
export async function syncDrafts(userId: string): Promise<number> {
  if (syncing || !navigator.onLine) return 0;
  syncing = true;
  let sent = 0;
  try {
    for (const draft of await listDrafts(userId)) {
      try {
        const images = [];
        for (const p of draft.photos) {
          const url = p.url ?? (await upload("uploads", await compressImage(p.blob!))).url;
          images.push({ url, isCover: p.isCover });
        }
        await api(`sales/${draft.saleId}/items`, "POST", { ...draft.fields, images, clientKey: draft.key });
        await removeDraft(draft.key);
        sent += 1;
      } catch (err) {
        if (err instanceof OfflineError) break;
        console.warn("A saved item could not be posted yet", err);
      }
    }
  } finally {
    syncing = false;
  }
  return sent;
}
