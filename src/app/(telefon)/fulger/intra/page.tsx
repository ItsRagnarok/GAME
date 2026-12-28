import { connection } from "next/server";
import { Suspense } from "react";
import type { Metadata, Viewport } from "next";
import { fulgerMode } from "@/lib/auth";
import { accountsOn } from "@/lib/conturi";
import { googleOn } from "@/lib/google";
import { appleOn } from "@/lib/apple";
import { Intra } from "./intra";

export const metadata: Metadata = {
  metadataBase: new URL("https://www.fulger.app"),
  title: "Fulger",
  description: "Chat rapid.",
  applicationName: "Fulger",
  openGraph: { title: "Fulger", description: "Chat rapid.", images: [{ url: "/fulger-512.png", width: 512, height: 512 }] },
  appleWebApp: { capable: true, title: "Fulger", statusBarStyle: "black-translucent" },
};
export const viewport: Viewport = { themeColor: "#0E0E0D", viewportFit: "cover", maximumScale: 1, userScalable: false };

// Modul de intrare (Google sau cod) se citește la fiecare cerere, ca să urmeze setările serverului.
async function Mode() {
  await connection();
  return <Intra mode={fulgerMode()} accounts={accountsOn()} google={accountsOn() && googleOn()} apple={accountsOn() && appleOn()} />;
}

export default function IntraPage() {
  return (
    <>
      <script src="/v.js" async />
      <Suspense fallback={<div className="fixed inset-0 bg-[#0E0E0D]" />}>
        <Mode />
      </Suspense>
    </>
  );
}
