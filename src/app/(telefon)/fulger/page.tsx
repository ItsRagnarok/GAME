import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import { headers } from "next/headers";
import { accountOf, sessionEmail } from "@/lib/auth";
import { limbaDinCerere, limbaSalvata, setLimba, type Limba } from "@/lib/limba";
import { Fulger } from "./fulger";

export const metadata: Metadata = {
  metadataBase: new URL("https://www.fulger.app"),
  title: "Fulger",
  description: "Chat rapid.",
  applicationName: "Fulger",
  openGraph: { title: "Fulger", description: "Chat rapid.", images: [{ url: "/fulger-512.png", width: 512, height: 512 }] },
  appleWebApp: { capable: true, title: "Fulger", statusBarStyle: "black-translucent" },
};

export const viewport: Viewport = {
  themeColor: "#0E0E0D",
  viewportFit: "cover",
  maximumScale: 1,
  userScalable: false,
  interactiveWidget: "resizes-content",
};

export default function FulgerPage() {
  return (
    <>
      <script src="/v.js" async />
      <Suspense fallback={<div className="fixed inset-0 bg-[#0E0E0D]" />}>
        <CuCont />
      </Suspense>
    </>
  );
}

/** Al cui e contul: datele din telefon sunt ale unui singur cont. */
async function CuCont() {
  const h = await headers();
  const cont = await accountOf(h);
  // Limba: cea salvată a contului; la prima intrare se alege singură (cookie-ul pus după țară) și se salvează.
  let limba: Limba = limbaDinCerere(h);
  let limbaNoua = false;
  if (cont !== "eu" || (await sessionEmail(h))) {
    const salvata = await limbaSalvata(cont).catch(() => null);
    if (salvata) limba = salvata;
    else {
      await setLimba(cont, limba).catch(() => {});
      // Anunțul doar dacă s-a salvat (altfel ar apărea la fiecare intrare).
      limbaNoua = limba === "en" && (await limbaSalvata(cont).catch(() => null)) === "en";
    }
  }
  return <Fulger cont={cont} limba={limba} limbaNoua={limbaNoua} />;
}
