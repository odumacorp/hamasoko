"use client";
import { useEffect, useRef, useState } from "react";
import type * as Leaflet from "leaflet";
import { useT } from "./providers";

export type Marker = { id: string; lat: number; lng: number; label: string; kind: "item" | "sale"; title: string };

type Props = {
  center: { lat: number; lng: number };
  zoom?: number;
  markers?: Marker[];
  /** Approximate area (before a buyer is chosen). */
  circle?: { lat: number; lng: number; radius: number };
  /** Exact spot, shown only after reservation or while choosing a pin. */
  pin?: { lat: number; lng: number };
  onPick?: (p: { lat: number; lng: number }) => void;
  onMove?: (p: { lat: number; lng: number }) => void;
  onSelect?: (id: string) => void;
  className?: string;
  label: string;
};

const escape = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

export function MapView({ center, zoom = 13, markers = [], circle, pin, onPick, onMove, onSelect, className = "h-64", label }: Props) {
  const t = useT();
  const holder = useRef<HTMLDivElement>(null);
  const map = useRef<Leaflet.Map | null>(null);
  const lib = useRef<typeof Leaflet | null>(null);
  const layers = useRef<{ cluster?: Leaflet.MarkerClusterGroup; circle?: Leaflet.Circle; pin?: Leaflet.Marker }>({});
  const handlers = useRef({ onPick, onMove, onSelect });
  handlers.current = { onPick, onMove, onSelect };
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let gone = false;
    void (async () => {
      const L = (await import("leaflet")).default;
      await import("leaflet.markercluster");
      if (gone || !holder.current) return;
      lib.current = L;
      const m = L.map(holder.current, { zoomControl: true, attributionControl: true }).setView([center.lat, center.lng], zoom);
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 18,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>',
      }).addTo(m);
      m.on("click", (e) => handlers.current.onPick?.({ lat: e.latlng.lat, lng: e.latlng.lng }));
      m.on("dragend", () => handlers.current.onMove?.(m.getCenter()));
      map.current = m;
      setReady(true);
    })();
    return () => {
      gone = true;
      map.current?.remove();
      map.current = null;
      layers.current = {};
    };
    // The map is created once; later changes are applied below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const m = map.current;
    if (ready && m && (Math.abs(m.getCenter().lat - center.lat) > 1e-4 || Math.abs(m.getCenter().lng - center.lng) > 1e-4))
      m.setView([center.lat, center.lng], m.getZoom(), { animate: false });
  }, [ready, center.lat, center.lng]);

  useEffect(() => {
    const L = lib.current;
    const m = map.current;
    if (!ready || !L || !m) return;
    layers.current.cluster?.remove();
    const cluster = L.markerClusterGroup({
      showCoverageOnHover: false,
      maxClusterRadius: 45,
      iconCreateFunction: (c) => L.divIcon({ html: String(c.getChildCount()), className: "cluster-pin", iconSize: [48, 48] }),
    });
    for (const x of markers) {
      const icon = x.kind === "item"
        ? L.divIcon({ html: escape(x.label), className: "price-pin", iconSize: undefined })
        : L.divIcon({ html: escape(x.label), className: "sale-pin", iconSize: [48, 48] });
      const marker = L.marker([x.lat, x.lng], { icon, title: x.title, alt: x.title, keyboard: true });
      marker.on("click", () => handlers.current.onSelect?.(x.id));
      marker.on("keypress", () => handlers.current.onSelect?.(x.id));
      marker.on("add", () => marker.getElement()?.setAttribute("data-marker", x.id));
      cluster.addLayer(marker);
    }
    cluster.addTo(m);
    layers.current.cluster = cluster;
  }, [ready, markers]);

  useEffect(() => {
    const L = lib.current;
    const m = map.current;
    if (!ready || !L || !m) return;
    layers.current.circle?.remove();
    layers.current.pin?.remove();
    if (circle) layers.current.circle = L.circle([circle.lat, circle.lng], { radius: circle.radius, color: "#1F7A72", fillOpacity: 0.15, interactive: false }).addTo(m);
    if (pin) layers.current.pin = L.marker([pin.lat, pin.lng], { icon: L.divIcon({ className: "sale-pin", html: "&#9679;", iconSize: [34, 34] }), alt: t("Pickup spot") }).addTo(m);
  }, [ready, circle?.lat, circle?.lng, circle?.radius, pin?.lat, pin?.lng, t]); // eslint-disable-line react-hooks/exhaustive-deps

  return <div ref={holder} role="region" aria-label={label} data-testid="map" data-ready={ready} className={`z-0 w-full overflow-hidden rounded-card border border-line bg-teal-50 ${className}`} />;
}
