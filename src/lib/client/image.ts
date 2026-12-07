"use client";

const TARGET = 200 * 1024;

/**
 * Shrinks a photo to about 200 KB before it is sent. Drawing it on a canvas
 * also leaves behind the location data phones store inside photos.
 */
export async function compressImage(file: Blob): Promise<Blob> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    return file; // The server checks and converts anything the browser cannot read.
  }
  let best: Blob = file;
  for (const [max, quality] of [[1600, 0.8], [1600, 0.65], [1280, 0.65], [1080, 0.6]]) {
    const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const g = canvas.getContext("2d");
    if (!g) break;
    g.fillStyle = "#fff";
    g.fillRect(0, 0, canvas.width, canvas.height);
    g.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", quality));
    if (!blob) break;
    best = blob;
    if (blob.size <= TARGET) break;
  }
  bitmap.close();
  return best;
}
