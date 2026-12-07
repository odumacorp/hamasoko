"use client";
import { useMemo } from "react";
import { useRouter } from "next/navigation";
import type { SaleCardData } from "@/lib/types";
import { track } from "@/lib/client/api";
import { useT } from "./providers";
import { MapView, type Marker } from "./map";

export function SalesMap({ sales, center }: { sales: SaleCardData[]; center: { lat: number; lng: number } }) {
  const t = useT();
  const router = useRouter();
  const markers = useMemo<Marker[]>(
    () => sales.map((s) => ({ id: s.id, lat: s.lat, lng: s.lng, kind: "sale", label: String(s.itemCount), title: t("{name}'s moving sale", { name: s.sellerName }) })),
    [sales, t],
  );
  return (
    <MapView label={t("Map of moving sales")} center={center} zoom={11} markers={markers} className="h-72"
      onSelect={(id) => {
        track("map_use", { saleId: id });
        router.push(`/sales/${id}`);
      }} />
  );
}
