"use client";

export class ApiError extends Error {
  constructor(public status: number, message: string, public fields: Record<string, string> = {}) {
    super(message);
  }
}

export class OfflineError extends Error {}

const csrf = () => document.cookie.match(/(?:^|; )hs_csrf=([^;]+)/)?.[1] ?? "";

export async function api<T = any>(path: string, method = "GET", body?: unknown): Promise<T> {
  const form = typeof FormData !== "undefined" && body instanceof FormData;
  let res: Response;
  try {
    res = await fetch(`/api/${path}`, {
      method,
      headers: {
        "x-csrf-token": csrf(),
        ...(body && !form ? { "Content-Type": "application/json" } : {}),
      },
      body: form ? (body as FormData) : body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new OfflineError("You are offline. Check your connection and try again.");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, data.error ?? "Something went wrong on our side. Please try again.", data.fields);
  return data as T;
}

/** Upload with a progress figure from 0 to 1. */
export function upload(path: string, file: Blob, onProgress?: (p: number) => void): Promise<{ url: string }> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `/api/${path}`);
    xhr.setRequestHeader("x-csrf-token", csrf());
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress?.(e.loaded / e.total);
    xhr.onerror = () => reject(new OfflineError("You are offline. Check your connection and try again."));
    xhr.onload = () => {
      let data: any = {};
      try { data = JSON.parse(xhr.responseText); } catch {}
      if (xhr.status >= 200 && xhr.status < 300) resolve(data);
      else reject(new ApiError(xhr.status, data.error ?? "That photo could not be uploaded."));
    };
    const form = new FormData();
    form.set("file", file, "photo.jpg");
    xhr.send(form);
  });
}

export function track(type: string, data: { itemId?: string; saleId?: string; term?: string; path?: string; area?: string } = {}) {
  void fetch("/api/events", {
    method: "POST",
    keepalive: true,
    headers: { "Content-Type": "application/json", "x-csrf-token": csrf() },
    body: JSON.stringify({ type, ...data }),
  }).catch(() => {});
}
