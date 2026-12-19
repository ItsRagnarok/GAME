// Pentru clipuri: animația reală a fulgerului din aplicație (trăsnetul, descărcările, scânteile), pusă într-o pagină statică.
import { useRef } from "react";
import { createRoot } from "react-dom/client";
import { Trasnet } from "../../src/app/(telefon)/fulger/logo";

function Scena({ a, z, size }: { a: HTMLElement; z: HTMLElement; size: number }) {
  const anchor = useRef<HTMLElement | null>(a);
  const zona = useRef<HTMLElement | null>(z);
  return <Trasnet anchor={anchor} zona={zona} color="#C6FF4A" size={size} />;
}

(window as unknown as { pornesteFulger: (a: HTMLElement, z: HTMLElement, gazda: HTMLElement, size: number) => void }).pornesteFulger = (a, z, gazda, size) =>
  createRoot(gazda).render(<Scena a={a} z={z} size={size} />);
