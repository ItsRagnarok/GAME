import type { Metadata } from "next";
import { Geist } from "next/font/google";
import "./globals.css";
import { TEMA_SCRIPT } from "./(telefon)/fulger/tema";

const geist = Geist({ variable: "--font-geist-sans", subsets: ["latin", "latin-ext"] });

export const metadata: Metadata = {
  title: "Atelier · agenți AI configurabili",
  description: "Prototip: construiești un agent AI în română, îl configurezi cum vrei și îl publici.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ro" className={`${geist.variable} h-full antialiased`} suppressHydrationWarning>
      <body className="min-h-full bg-stone-50 font-sans text-stone-800">
        <script dangerouslySetInnerHTML={{ __html: TEMA_SCRIPT }} />
        {children}
      </body>
    </html>
  );
}
