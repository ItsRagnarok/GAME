import { Redirect } from "expo-router";
import { useStore } from "@/lib/store";

export default function Start() {
  const authed = useStore((a) => a.authed);
  return <Redirect href={authed ? "/chat" : "/login"} />;
}
