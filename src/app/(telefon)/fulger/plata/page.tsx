import { connection } from "next/server";
import { headers } from "next/headers";
import { Suspense } from "react";
import type { Metadata, Viewport } from "next";
import { sessionEmail } from "@/lib/auth";
import { priceLabel, proLabel, stripeOn } from "@/lib/stripe";
import { Plata } from "./plata";

export const metadata: Metadata = { title: "Fulger · Plată", robots: { index: false } };
export const viewport: Viewport = { themeColor: "#0E0E0D", viewportFit: "cover", maximumScale: 1, userScalable: false };

async function Content() {
  await connection();
  return <Plata email={await sessionEmail(await headers())} price={priceLabel()} proPrice={proLabel()} ready={stripeOn()} />;
}

export default function PlataPage() {
  return (
    <>
      <script src="/v.js" async />
      <Suspense fallback={<div className="fixed inset-0 bg-[#0E0E0D]" />}>
        <Content />
      </Suspense>
    </>
  );
}
