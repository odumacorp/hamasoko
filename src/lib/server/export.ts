import { Prisma } from "@prisma/client";
import { db } from "./db";
import { notFound } from "./errors";

// Secrets stay in the database.
const HIDDEN = new Set(["passwordHash", "tokenHash", "codeHash", "p256dh", "auth"]);
const SKIP = new Set(["Session", "Otp", "PushSubscription"]);

export const EXPORT_TABLES = Prisma.dmmf.datamodel.models.map((m) => m.name).filter((n) => !SKIP.has(n));

function cell(v: unknown) {
  if (v == null) return "";
  let s = v instanceof Date ? v.toISOString() : String(v);
  // Stops spreadsheet programs treating user text as a formula.
  if (typeof v === "string" && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export async function exportCsv(table: string) {
  if (!EXPORT_TABLES.includes(table as Prisma.ModelName)) throw notFound();
  const model = Prisma.dmmf.datamodel.models.find((m) => m.name === table)!;
  const columns = model.fields.filter((f) => f.kind === "scalar" && !HIDDEN.has(f.name)).map((f) => f.name);
  const delegate = (db as unknown as Record<string, { findMany: () => Promise<Record<string, unknown>[]> }>)[table[0].toLowerCase() + table.slice(1)];
  const rows = await delegate.findMany();
  return [columns.join(","), ...rows.map((r) => columns.map((c) => cell(r[c])).join(","))].join("\r\n");
}
