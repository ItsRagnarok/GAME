import type { Metadata } from "next";
import { Geist } from "next/font/google";
import "./globals.css";
import { TEMA_SCRIPT } from "./(telefon)/fulger/tema";
import { LIMBA_SCRIPT } from "./(telefon)/fulger/limba";
import { FUM_SCRIPT } from "./(telefon)/fulger/trasnet-script";
import { Traducere } from "./(telefon)/fulger/traducere";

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
        <script dangerouslySetInnerHTML={{ __html: LIMBA_SCRIPT }} />
        <script dangerouslySetInnerHTML={{ __html: FUM_SCRIPT }} />
        <Traducere />
        {children}
      </body>
    </html>
  );
}
