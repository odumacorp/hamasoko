"use client";
import { useEffect } from "react";
import { track } from "@/lib/client/api";

export function TrackView({ itemId, saleId }: { itemId?: string; saleId?: string }) {
  useEffect(() => {
    if (itemId) track("item_view", { itemId, saleId });
  }, [itemId, saleId]);
  return null;
}
