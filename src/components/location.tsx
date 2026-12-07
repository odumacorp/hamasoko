"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { LocateFixed, Loader2 } from "lucide-react";
import { useApp } from "./providers";

/** Asks the phone where it is and remembers it for distances. */
export function UseMyLocation({ onFound, className = "btn btn-quiet" }: { onFound?: (p: { lat: number; lng: number }) => void; className?: string }) {
  const { t, toast } = useApp();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const fail = () => {
    setBusy(false);
    toast(t("We could not get your location. Check that location is allowed."), "error");
  };
  return (
    <button type="button" className={className} disabled={busy}
      onClick={() => {
        if (!navigator.geolocation) return fail();
        setBusy(true);
        navigator.geolocation.getCurrentPosition(
          ({ coords }) => {
            setBusy(false);
            const p = { lat: coords.latitude, lng: coords.longitude };
            // Rounded to about 100 m before it is stored.
            document.cookie = `hs_loc=${p.lat.toFixed(3)},${p.lng.toFixed(3)}; path=/; max-age=2592000; samesite=lax`;
            toast(t("Location updated."));
            if (onFound) onFound(p);
            router.refresh();
          },
          fail,
          { timeout: 10_000, maximumAge: 60_000 },
        );
      }}>
      {busy ? <Loader2 size={20} className="animate-spin" aria-hidden /> : <LocateFixed size={20} aria-hidden />} {t("Use my location")}
    </button>
  );
}
