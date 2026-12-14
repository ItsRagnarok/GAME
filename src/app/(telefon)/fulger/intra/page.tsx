import { connection } from "next/server";
import { Suspense } from "react";
import type { Metadata, Viewport } from "next";
import { fulgerMode } from "@/lib/auth";
import { Intra } from "./intra";

export const metadata: Metadata = { title: "Fulger" };
export const viewport: Viewport = { themeColor: "#0E0E0D", viewportFit: "cover", maximumScale: 1, userScalable: false };

// Modul de intrare (Google sau cod) se citește la fiecare cerere, ca să urmeze setările serverului.
async function Mode() {
  await connection();
  return <Intra mode={fulgerMode()} />;
}

export default function IntraPage() {
  return (
    <Suspense fallback={<div className="fixed inset-0 bg-[#0E0E0D]" />}>
      <Mode />
    </Suspense>
  );
}
