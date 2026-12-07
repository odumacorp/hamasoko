import { db } from "./db";
import { now } from "./clock";

export const EVENT_TYPES = [
  "page_view", "card_click", "item_view", "interest", "chat_start", "reservation", "sale",
  "search", "map_use", "share",
] as const;
export type EventType = (typeof EVENT_TYPES)[number];

export async function record(
  type: EventType,
  data: { userId?: string; anonId?: string; itemId?: string; saleId?: string; area?: string; term?: string; path?: string } = {},
) {
  await db.analyticsEvent.create({ data: { type, createdAt: now(), ...data } });
}
