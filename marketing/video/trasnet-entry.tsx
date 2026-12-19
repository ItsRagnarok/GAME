// Pentru clipuri: animația reală a fulgerului din aplicație (trăsnetul, descărcările, scânteile), pusă într-o pagină statică.
import { useRef } from "react";
import { createRoot } from "react-dom/client";
import { Trasnet } from "../../src/app/(telefon)/fulger/logo";
import { sunet, sunetPocnet, sunetScanteie, sunetTrasnet } from "../../src/app/(telefon)/fulger/sunete";

function Scena({ a, z, size, color }: { a: HTMLElement; z: HTMLElement; size: number; color?: string }) {
  const anchor = useRef<HTMLElement | null>(a);
  const zona = useRef<HTMLElement | null>(z);
  return <Trasnet anchor={anchor} zona={zona} color={color} size={size} />;
}

(window as unknown as { pornesteFulger: (a: HTMLElement, z: HTMLElement, gazda: HTMLElement, size: number, color?: string) => void }).pornesteFulger = (a, z, gazda, size, color) =>
  createRoot(gazda).render(<Scena a={a} z={z} size={size} color={color} />);

(window as unknown as { sunete: object }).sunete = { sunet, sunetPocnet, sunetScanteie, sunetTrasnet };
