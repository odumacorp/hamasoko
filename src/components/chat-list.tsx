"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useApp } from "./providers";

/** Reloads the list of chats when something new arrives. */
export function RefreshOnMessage() {
  const { subscribe } = useApp();
  const router = useRouter();
  useEffect(() => subscribe((e) => e.type === "message" && e.conversationId && router.refresh()), [subscribe, router]);
  return null;
}
