"use client";
import { useEffect } from "react";
import Link from "next/link";
import { Art } from "@/components/illustrations";
import { useApp } from "@/components/providers";

export default function ErrorPage({ error, reset }: { error: Error; reset: () => void }) {
  const { t, viewer } = useApp();
  useEffect(() => console.error(error), [error]);
  return (
    <div className="card flex flex-col items-center gap-3 p-8 text-center">
      <Art name="lost" />
      <h1>{t("Something went wrong")}</h1>
      <p className="text-muted">{t("Please try again. Your saved things are safe.")}</p>
      <div className="flex gap-3">
        <button type="button" className="btn btn-primary" onClick={reset}>{t("Try again")}</button>
        <Link href={viewer ? "/home" : "/"} className="btn btn-quiet">{t("Home")}</Link>
      </div>
    </div>
  );
}
