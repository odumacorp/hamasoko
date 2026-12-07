import { readFile } from "node:fs/promises";
import path from "node:path";
import { uploadDir } from "@/lib/server/storage";

export const runtime = "nodejs";

/** Serves photos kept on local disk. Production uses S3-compatible storage. */
export async function GET(_req: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const root = uploadDir();
  const file = path.resolve(/*turbopackIgnore: true*/ root, ...(await params).path);
  if (!file.startsWith(root + path.sep) || !file.endsWith(".jpg")) return new Response("Not found", { status: 404 });
  try {
    return new Response(new Uint8Array(await readFile(file)), {
      headers: { "Content-Type": "image/jpeg", "Cache-Control": "public, max-age=31536000, immutable" },
    });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
