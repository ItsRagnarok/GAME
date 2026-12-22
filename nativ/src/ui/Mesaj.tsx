// Textul unui mesaj, ca pe site: **îngroșat**, liste, titluri, linkuri [text](url), adrese simple și poze ![descriere](url).
import * as WebBrowser from "expo-web-browser";
import { memo, useState, type ReactNode } from "react";
import { Image, Pressable, useWindowDimensions, View, type TextStyle } from "react-native";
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

// Ca pe site: text-[15px] leading-[1.45] (15/21.75).
const FS = 15;
const LH = 22;

type Opt = { color: string; maxW: number; onLongPress?: () => void };

/** O bucată de rând: text, îngroșat, link sau poză. `w` = grosimea textului obișnuit (titlurile sunt semibold). */
function inline(s: string, o: Opt, key: string, w: "regular" | "semibold" = "regular"): ReactNode[] {
  const out: ReactNode[] = [];
  let run: ReactNode[] = [];
  const flush = () => {
    if (!run.length) return;
    out.push(
      <T brut key={`${key}t${out.length}`} weight={w} onLongPress={o.onLongPress} style={{ fontSize: FS, lineHeight: LH, color: o.color }}>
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
    // <strong> pe site: bold (700).
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      run.push(
        <T brut key={i} weight="bold" style={{ fontSize: FS, lineHeight: LH, color: o.color }}>
          {part.slice(2, -2)}
        </T>,
      );
      return;
    }
    const link = part.match(/^\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)$/);
    const url = link ? link[2] : /^https?:\/\//.test(part) ? part : null;
    if (url) {
      // Ca pe site: linkul are culoarea textului, subliniat.
      run.push(
        <T brut key={i} weight={w} accessibilityRole="link" onPress={() => deschideLink(url)} onLongPress={o.onLongPress} suppressHighlighting={false} style={linkStyle(o.color)}>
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

const linkStyle = (color: string): TextStyle => ({ fontSize: FS, lineHeight: LH, color, textDecorationLine: "underline" });

/** Răspunsul lui Fulger, cu paragrafe, liste, linkuri și poze. */
export const TextFulger = memo(function TextFulger({ text, color, maxW, onLongPress }: { text: string; color: string; maxW: number; onLongPress?: () => void }) {
  const parti = bucatiSms(text);
  if (parti.length === 1 && parti[0].tip === "text") return <Paragrafe text={text} color={color} maxW={maxW} onLongPress={onLongPress} />;
  // Cardurile SMS au marginea lor (8 sus și jos), ca pe site.
  return (
    <View>
      {parti.map((b, i) => (b.tip === "sms" ? <CardSms key={i} {...b} /> : <Paragrafe key={i} text={b.text} color={color} maxW={maxW} onLongPress={onLongPress} />))}
    </View>
  );
});

/** Un rând de listă; `nr` = numărul scris de el (null = bulină). */
type Punct = { nr: number | null; text: string };
type Bloc = { k: "p"; text: string; h: boolean } | { k: "l"; items: Punct[] };

/** Ca pe site: paragrafele la 8 una de alta, listele cu buline (pl-5) sau cu numerele lui (pl-6), 2 între rânduri, 4 sus și jos. */
function Paragrafe({ text, color, maxW, onLongPress }: { text: string; color: string; maxW: number; onLongPress?: () => void }) {
  const o: Opt = { color, maxW, onLongPress };
  // Mărimea textului aleasă în telefon: coloana numerelor crește odată cu ele.
  const { fontScale } = useWindowDimensions();
  const blocuri: Bloc[] = [];
  let list: Punct[] = [];
  const flush = () => {
    if (!list.length) return;
    blocuri.push({ k: "l", items: list });
    list = [];
  };
  for (const line of text.split("\n")) {
    const m = line.match(/^\s*(?:[-*•]|(\d{1,3})\.)\s+(.*)$/);
    if (m) {
      const nr = m[1] ? Number(m[1]) : null;
      // Buline printre numere: fiecare fel în lista lui, iar numerele merg mai departe.
      if (list.length && (list[0].nr === null) !== (nr === null)) flush();
      list.push({ nr, text: m[2] });
      continue;
    }
    flush();
    if (!line.trim()) continue;
    const h = line.match(/^#{1,4}\s+(.*)$/);
    blocuri.push({ k: "p", text: h ? h[1] : line, h: !!h });
  }
  flush();
  return (
    <View>
      {blocuri.map((b, j) => {
        const k = `b${j}`;
        // Marginile se adună ca pe site: după o listă 4, altfel 8; o listă are 4 sus (și jos, dacă e ultima).
        const sus = j === 0 ? (b.k === "l" ? 4 : 0) : blocuri[j - 1].k === "l" ? 4 : 8;
        if (b.k === "p")
          return (
            <View key={k} style={{ marginTop: sus }}>
              {inline(b.text, o, k, b.h ? "semibold" : "regular")}
            </View>
          );
        // Coloana numerelor: destul de lată pentru cel mai lung.
        const cifre = Math.max(...b.items.map((li) => String(li.nr ?? "").length));
        return (
          <View key={k} style={{ marginTop: sus, marginBottom: j === blocuri.length - 1 ? 4 : 0, gap: 2 }}>
            {b.items.map((li, i) => (
              <View key={i} style={{ flexDirection: "row" }}>
                {li.nr === null ? (
                  <View style={{ width: 20 }}>
                    <View style={{ width: 5, height: 5, borderRadius: 2.5, marginLeft: 10, marginTop: 8.5, backgroundColor: color }} />
                  </View>
                ) : (
                  <T brut style={{ width: (10 + 9 * cifre) * fontScale + 5, paddingRight: 5, textAlign: "right", fontSize: FS, lineHeight: LH, color, fontVariant: ["tabular-nums"] }}>
                    {`${li.nr}.`}
                  </T>
                )}
                {/* Se strânge cât e nevoie, fără „flex: 1”: bula se lărgește după text, și când răspunsul e doar o listă. */}
                <View style={{ flexShrink: 1 }}>{inline(li.text, o, `${k}-${i}`)}</View>
              </View>
            ))}
          </View>
        );
      })}
    </View>
  );
}

/** Mesajul tău: adresele devin linkuri. */
export const TextTau = memo(function TextTau({ text, onLongPress }: { text: string; onLongPress?: () => void }) {
  useAccent();
  return (
    <T brut weight="medium" onLongPress={onLongPress} style={{ fontSize: FS, lineHeight: LH, color: C.onLime }}>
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
