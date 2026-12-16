import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import { accountOf } from "@/lib/auth";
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

export default async function FulgerPage() {
  // Al cui e contul: datele din telefon sunt ale unui singur cont.
  const cont = await accountOf(await headers());
  return <Fulger cont={cont} />;
}
