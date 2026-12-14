import type { Metadata } from "next";
import { Geist } from "next/font/google";
import "./globals.css";

const geist = Geist({ variable: "--font-geist-sans", subsets: ["latin", "latin-ext"] });

export const metadata: Metadata = {
  title: "Atelier · agenți AI configurabili",
  description: "Prototip: construiești un agent AI în română, îl configurezi cum vrei și îl publici.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ro" className={`${geist.variable} h-full antialiased`}>
      <body className="min-h-full bg-stone-50 font-sans text-stone-800">{children}</body>
    </html>
  );
}
