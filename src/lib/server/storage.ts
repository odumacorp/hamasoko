import { randomBytes } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { AwsClient } from "aws4fetch";
import { bad } from "./errors";

export const MAX_UPLOAD_BYTES = 8 * 1024 * 1024;
const TARGET_BYTES = 220 * 1024;

export const uploadDir = () => path.resolve(/*turbopackIgnore: true*/ process.env.UPLOAD_DIR || "./uploads");

export const publicPrefix = () =>
  process.env.STORAGE_DRIVER === "s3" ? `${(process.env.S3_PUBLIC_URL ?? "").replace(/\/$/, "")}/` : "/uploads/";

async function put(key: string, data: Buffer) {
  if (process.env.STORAGE_DRIVER === "s3") {
    const client = new AwsClient({
      accessKeyId: process.env.S3_ACCESS_KEY_ID ?? "",
      secretAccessKey: process.env.S3_SECRET_ACCESS_KEY ?? "",
      region: process.env.S3_REGION || "auto",
      service: "s3",
    });
    const url = `${(process.env.S3_ENDPOINT ?? "").replace(/\/$/, "")}/${process.env.S3_BUCKET}/${key}`;
    const res = await client.fetch(url, {
      method: "PUT",
      body: new Uint8Array(data),
      headers: { "Content-Type": "image/jpeg", "Cache-Control": "public, max-age=31536000, immutable" },
    });
    if (!res.ok) throw new Error(`Storage upload failed with ${res.status}`);
    return;
  }
  const file = path.join(/*turbopackIgnore: true*/ uploadDir(), key);
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, data);
}

/**
 * Checks that the bytes really are a photo, then re-encodes them. Re-encoding
 * drops all metadata, including the GPS position phones write into photos.
 */
export async function processImage(input: Buffer) {
  if (input.length > MAX_UPLOAD_BYTES) throw bad("That photo is too large. Choose one under 8 MB.");
  let format: string | undefined;
  try {
    format = (await sharp(input).metadata()).format;
  } catch {
    format = undefined;
  }
  if (!format || !["jpeg", "png", "webp", "heif"].includes(format))
    throw bad("Please upload a photo (JPG, PNG or WebP).");

  const base = sharp(input).rotate().flatten({ background: "#ffffff" });
  let full: Buffer = Buffer.alloc(0);
  for (const [width, quality] of [[1600, 80], [1600, 68], [1280, 66], [1080, 60]]) {
    full = await base.clone().resize({ width, height: width, fit: "inside", withoutEnlargement: true }).jpeg({ quality, mozjpeg: true }).toBuffer();
    if (full.length <= TARGET_BYTES) break;
  }
  const thumb = await base.clone().resize({ width: 480, height: 480, fit: "cover" }).jpeg({ quality: 70, mozjpeg: true }).toBuffer();
  return { full, thumb };
}

/** Saves a photo under the owner's folder and returns its public address. */
export async function savePhoto(input: Buffer, ownerId: string, name = randomBytes(12).toString("hex")) {
  const { full, thumb } = await processImage(input);
  const key = `u/${ownerId}/${name}`;
  await put(`${key}.jpg`, full);
  await put(`${key}_t.jpg`, thumb);
  return `${publicPrefix()}${key}.jpg`;
}

export const ownsPhoto = (url: string, ownerId: string) =>
  url.startsWith(`${publicPrefix()}u/${ownerId}/`) && /\/[a-z0-9_-]+\.jpg$/i.test(url) && !url.includes("..");
