import { memo } from "react";
import Svg, { Path } from "react-native-svg";
import { C, useAccent } from "@/lib/theme";

export const BOLT = "M15.6 1 4.4 13.6h6.9L8.6 23l11.1-12.7h-6.9z";

export const Bolt = memo(function Bolt({ size = 24, color }: { size?: number; color?: string }) {
  const acc = useAccent();
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessibilityElementsHidden importantForAccessibility="no">
      <Path d={BOLT} fill={color ?? acc} />
    </Svg>
  );
});

/** Iconițe din linii (meniu, înapoi, trimite…), aceleași ca pe site. */
export const Icon = memo(function Icon({ d, size = 22, color = C.soft, width = 2.2, fill }: { d: string; size?: number; color?: string; width?: number; fill?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" accessibilityElementsHidden importantForAccessibility="no">
      <Path d={d} stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" fill={fill ?? "none"} />
    </Svg>
  );
});

export const ICONS = {
  menu: "M4 7h16M4 12h16M4 17h10",
  back: "M15 5l-7 7 7 7",
  up: "M12 19V5M5 12l7-7 7 7",
  close: "M6 6l12 12M18 6L6 18",
  chat: "M4 5h16v11H9l-5 4z",
  // Roata dințată și glisoarele, ca în meniul de pe site.
  gear: "M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z",
  sliders: "M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0M18 6a2 2 0 1 1-4 0 2 2 0 1 1 4 0zM12 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0zM20 18a2 2 0 1 1-4 0 2 2 0 1 1 4 0z",
  plus: "M12 5v14M5 12h14",
  out: "M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 8l-4 4 4 4M6 12h10",
  chogni: "M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.4 1 1.1 1 1.8V16h5v-.3c0-.7.4-1.4 1-1.8A6 6 0 0 0 12 3z",
  link: "M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1",
  nucleu: "M14.2 12a2.2 2.2 0 1 1-4.4 0 2.2 2.2 0 1 1 4.4 0zM6.6 7a1.6 1.6 0 1 1-3.2 0 1.6 1.6 0 1 1 3.2 0zM20.6 6a1.6 1.6 0 1 1-3.2 0 1.6 1.6 0 1 1 3.2 0zM7.6 18a1.6 1.6 0 1 1-3.2 0 1.6 1.6 0 1 1 3.2 0zM19.6 17a1.6 1.6 0 1 1-3.2 0 1.6 1.6 0 1 1 3.2 0zM6.3 8l4 2.8M17.6 7.1l-4 3.4M7.3 16.9l3-3.3M16.6 16l-3-2.6",
  search: "M17.5 11a6.5 6.5 0 1 1-13.0 0 6.5 6.5 0 1 1 13.0 0zM20 20l-4.2-4.2",
  thumb: "M7 10v11M15 5.9 14 10h5.8a2 2 0 0 1 2 2.3l-1.4 7a2 2 0 0 1-2 1.7H7a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.8L12 3a2.1 2.1 0 0 1 3 2.9Z",
  share: "M12 15V3M7 8l5-5 5 5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6",
  lock: "M7 11h10a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-6a2 2 0 0 1 2-2zM8 11V8a4 4 0 0 1 8 0v3",
};

/** Iconițele apelului vocal. */
export const CALL_ICONS = {
  phone: "M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2",
  mic: "M9 6a3 3 0 0 1 6 0v5a3 3 0 0 1-6 0zM5 11a7 7 0 0 0 14 0M12 18v3",
  micoff: "M9 6a3 3 0 0 1 6 0v5a3 3 0 0 1-6 0zM5 11a7 7 0 0 0 14 0M12 18v3M3 3l18 18",
  cc: "M6 5h12a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V8a3 3 0 0 1 3-3zM10.5 10a2.2 2.2 0 1 0 0 4M17 10a2.2 2.2 0 1 0 0 4",
  back: "M15 5l-7 7 7 7",
};

/** Iconițele din chat (poze, vocal, ascultă, internet). */
export const CHAT_ICONS = {
  photo: "M6 4h12a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3zM4 18l5.5-5.5 3.5 3.5 2.5-2.5L20 18M9 8.2a1.8 1.8 0 1 0 0 3.6 1.8 1.8 0 1 0 0-3.6z",
  mic: "M9 6a3 3 0 0 1 6 0v5a3 3 0 0 1-6 0zM5 11a7 7 0 0 0 14 0M12 18v3",
  trash: "M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3",
  clock: "M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18zM12 7v5l3 2",
  check: "M5 12.5l4.5 4.5L19 7.5",
  speaker: "M11 5 6 9H3v6h3l5 4zM15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13",
  pause: "M8 5v14M16 5v14",
  down: "M12 5v14M5 12l7 7 7-7",
  wifiOff: "M2 8.5a15 15 0 0 1 20 0M5.5 12a10 10 0 0 1 13 0M9 15.5a5 5 0 0 1 6 0M3 3l18 18",
  doc: "M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v5h5M9 13h6M9 17h4",
  retry: "M4 12a8 8 0 1 0 2.3-5.7M4 4v4h4",
};
