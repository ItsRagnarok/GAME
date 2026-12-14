import type { Metadata, Viewport } from "next";
import { Fulger } from "./fulger";

export const metadata: Metadata = {
  metadataBase: new URL("https://fulger.electrofield.ro"),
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
  return <Fulger />;
}
