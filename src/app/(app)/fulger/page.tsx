import type { Metadata } from "next";
import { Fulger } from "./fulger";

export const metadata: Metadata = { title: "Fulger · Atelier" };

export default function FulgerPage() {
  return <Fulger />;
}
