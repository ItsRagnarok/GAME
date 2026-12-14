import type { Metadata, Viewport } from "next";
import { Fulger } from "./fulger";

export const metadata: Metadata = {
  title: "Fulger",
  appleWebApp: { capable: true, title: "Fulger", statusBarStyle: "black-translucent" },
};

export const viewport: Viewport = {
  themeColor: "#0E0E0D",
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
};

export default function FulgerPage() {
  return <Fulger />;
}
