"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Adminul se actualizează singur la 30 de secunde, ca bulinele de online să fie la zi. */
export function Reimprospatare() {
  const router = useRouter();
  useEffect(() => {
    const t = setInterval(() => document.visibilityState === "visible" && router.refresh(), 30_000);
    return () => clearInterval(t);
  }, [router]);
  return null;
}
