import type { Metadata, Viewport } from "next";
import { Intra } from "./intra";

export const metadata: Metadata = { title: "Fulger" };
export const viewport: Viewport = { themeColor: "#0E0E0D", viewportFit: "cover" };

export default function IntraPage() {
  return <Intra />;
}
