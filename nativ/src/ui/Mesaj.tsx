// Textul unui mesaj, ca pe site: **îngroșat**, liste, titluri, linkuri [text](url), adrese simple și poze ![descriere](url).
import * as WebBrowser from "expo-web-browser";
import { memo, useState, type ReactNode } from "react";
import { Image, Pressable, View, type TextStyle } from "react-native";
import { viaServer } from "@/lib/api";
import { C, useAccent } from "@/lib/theme";
import { T } from "@/ui/kit";
import { tr } from "@/lib/limba";
import { bucatiSms } from "@/lib/sms";
import { CardSms } from "@/ui/CardSms";

const URL_RE = /(!\[[^\]]*\]\(https?:\/\/[^)\s]+\)|\*\*[^*]+\*\*|\[[^\]]+\]\(https?:\/\/[^)\s]+\)|https?:\/\/[^\s<>()]*[^\s<>().,;:!?"'”»])/g;
const LINK_RE = /(https?:\/\/[^\s<>()]*[^\s<>().,;:!?"'”»])/g;

export function deschideLink(url: string) {
  void WebBrowser.openBrowserAsync(url, { controlsColor: C.lime, toolbarColor: C.bg, dismissButtonStyle: "close", presentationStyle: WebBrowser.WebBrowserPresentationStyle.PAGE_SHEET }).catch(() => {});
}

/** O poză din răspuns (trece prin serverul nostru). Dacă nu se încarcă, dispare. */
function PozaRaspuns({ url, alt, maxW, onLongPress }: { url: string; alt: string; maxW: number; onLongPress?: () => void }) {
  const [ar, setAr] = useState<number | null>(null);
  const [rau, setRau] = useState(false);
  if (rau) return null;
  const r = ar ?? 4 / 3;
  const h = Math.min(320, maxW / r);
  return (
    <Pressable accessibilityRole="imagebutton" accessibilityLabel={tr(alt || "Poză")} onPress={() => deschideLink(url)} onLongPress={onLongPress} style={{ marginVertical: 6 }}>
      <Image
        source={viaServer(url)}
        accessibilityIgnoresInvertColors
        onLoad={(e) => {
          const { width, height } = e.nativeEvent.source;
          if (width > 0 && height > 0) setAr(width / height);
        }}
        onError={() => setRau(true)}
        resizeMode="cover"
        style={{ width: h * r, height: h, borderRadius: 12, backgroundColor: "rgba(255,255,255,.05)" }}
      />
    </Pressable>
  );
}

type Opt = { color: string; linkColor: string; maxW: number; onLongPress?: () => void };

/** O bucată de rând: text, îngroșat, link sau poză. */
function inline(s: string, o: Opt, key: string): ReactNode[] {
  const out: ReactNode[] = [];
  let run: ReactNode[] = [];
  const flush = () => {
    if (!run.length) return;
    out.push(
      <T brut key={`${key}t${out.length}`} onLongPress={o.onLongPress} style={{ fontSize: 16, lineHeight: 23, color: o.color }}>
        {run}
      </T>,
    );
    run = [];
  };
  s.split(URL_RE).forEach((part, i) => {
    if (!part) return;
    const img = part.match(/^!\[([^\]]*)\]\((https?:\/\/[^)\s]+)\)$/);
    if (img) {
      flush();
      out.push(<PozaRaspuns key={`${key}i${i}`} url={img[2]} alt={img[1]} maxW={o.maxW} onLongPress={o.onLongPress} />);
      return;
    }
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      run.push(
        <T brut key={i} weight="semibold" style={{ fontSize: 16, lineHeight: 23, color: o.color }}>
          {part.slice(2, -2)}
        </T>,
      );
      return;
    }
    const link = part.match(/^\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)$/);
    const url = link ? link[2] : /^https?:\/\//.test(part) ? part : null;
    if (url) {
      run.push(
        <T brut key={i} accessibilityRole="link" onPress={() => deschideLink(url)} onLongPress={o.onLongPress} suppressHighlighting={false} style={linkStyle(o.linkColor)}>
          {link ? link[1] : part.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "")}
        </T>,
      );
      return;
    }
    run.push(part);
  });
  flush();
  return out;
}

const linkStyle = (color: string): TextStyle => ({ fontSize: 16, lineHeight: 23, color, textDecorationLine: "underline" });

/** Răspunsul lui Fulger, cu paragrafe, liste, linkuri și poze. */
export const TextFulger = memo(function TextFulger({ text, color, maxW, onLongPress }: { text: string; color: string; maxW: number; onLongPress?: () => void }) {
  const parti = bucatiSms(text);
  if (parti.length === 1 && parti[0].tip === "text") return <Paragrafe text={text} color={color} maxW={maxW} onLongPress={onLongPress} />;
  return (
    <View style={{ gap: 8 }}>
      {parti.map((b, i) => (b.tip === "sms" ? <CardSms key={i} {...b} /> : <Paragrafe key={i} text={b.text} color={color} maxW={maxW} onLongPress={onLongPress} />))}
    </View>
  );
});

function Paragrafe({ text, color, maxW, onLongPress }: { text: string; color: string; maxW: number; onLongPress?: () => void }) {
  const acc = useAccent();
  const o: Opt = { color, linkColor: acc, maxW, onLongPress };
  const blocks: ReactNode[] = [];
  let list: { mark: string; text: string }[] = [];
  const flush = () => {
    if (!list.length) return;
    const items = list;
    list = [];
    blocks.push(
      <View key={`l${blocks.length}`} style={{ gap: 3 }}>
        {items.map((li, i) => (
          <View key={i} style={{ flexDirection: "row", gap: 8, paddingLeft: 2 }}>
            <T brut style={{ fontSize: 16, lineHeight: 23, color: C.muted, minWidth: 14 }}>{li.mark}</T>
            <View style={{ flex: 1 }}>{inline(li.text, o, `l${blocks.length}-${i}`)}</View>
          </View>
        ))}
      </View>,
    );
  };
  for (const line of text.split("\n")) {
    const m = line.match(/^\s*([-*•]|\d+\.)\s+(.*)$/);
    if (m) {
      list.push({ mark: /\d/.test(m[1]) ? m[1] : "•", text: m[2] });
      continue;
    }
    flush();
    if (!line.trim()) continue;
    const h = line.match(/^#{1,4}\s+(.*)$/);
    const k = `p${blocks.length}`;
    blocks.push(<View key={k}>{h ? inline(`**${h[1].replace(/\*\*/g, "")}**`, o, k) : inline(line, o, k)}</View>);
  }
  flush();
  return <View style={{ gap: 8 }}>{blocks}</View>;
}

/** Mesajul tău: adresele devin linkuri. */
export const TextTau = memo(function TextTau({ text, onLongPress }: { text: string; onLongPress?: () => void }) {
  useAccent();
  return (
    <T brut weight="medium" onLongPress={onLongPress} style={{ fontSize: 16, lineHeight: 23, color: C.onLime }}>
      {text.split(LINK_RE).map((p, i) =>
        /^https?:\/\//.test(p) ? (
          <T brut key={i} weight="medium" accessibilityRole="link" onPress={() => deschideLink(p)} onLongPress={onLongPress} style={linkStyle(C.onLime)}>
            {p}
          </T>
        ) : (
          p
        ),
      )}
    </T>
  );
});
