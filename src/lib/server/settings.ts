import { db } from "./db";

export type Settings = {
  reservationHours: number;
  imageLimit: number;
  autoApproveVerified: boolean;
  hideEndedSales: boolean;
};

export const DEFAULT_SETTINGS: Settings = {
  reservationHours: 24,
  imageLimit: 10,
  autoApproveVerified: true,
  hideEndedSales: true,
};

export async function getSettings(): Promise<Settings> {
  const rows = await db.setting.findMany();
  const out: Record<string, unknown> = { ...DEFAULT_SETTINGS };
  for (const r of rows) if (r.key in out) out[r.key] = JSON.parse(r.value);
  return out as Settings;
}

export async function saveSettings(patch: Partial<Settings>) {
  for (const [key, v] of Object.entries(patch)) {
    const value = JSON.stringify(v);
    await db.setting.upsert({ where: { key }, create: { key, value }, update: { value } });
  }
}
