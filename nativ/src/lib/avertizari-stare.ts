// Ce avertizări de limită au fost arătate deja pe telefon, ca fiecare să apară o singură dată.
import AsyncStorage from "@react-native-async-storage/async-storage";
import type { ConsumScurt } from "./consum";
import { deAratat, type Avertizare, type Vazute } from "./avertizari";
import { limbaUi } from "./limba";
import { CHEIE_AVERTIZARI, laUitare } from "./profil";
import { dataText } from "./retragere";

/** undefined: încă nu am citit din telefon, deci nu arătăm nimic. */
let vazute: Vazute | undefined;
const citeste = () =>
  AsyncStorage.getItem(CHEIE_AVERTIZARI)
    .then((v) => {
      vazute ??= (JSON.parse(v || "{}") as Vazute) ?? {};
    })
    .catch(() => {
      vazute ??= {};
    });
export const avertizariCitite = citeste();
laUitare(() => {
  vazute = {};
});

/** Avertizarea de arătat acum; din clipa asta e ținută minte ca arătată. */
export function iaAvertizarea(d: ConsumScurt | null): Avertizare | null {
  if (!vazute) return null;
  const r = deAratat(d, vazute, limbaUi() === "en", (ms, en) => dataText(ms, en, false));
  if (!r) return null;
  vazute = r.vazute;
  void AsyncStorage.setItem(CHEIE_AVERTIZARI, JSON.stringify(vazute)).catch(() => {});
  return r.a;
}
/** Doar se uită: e ceva de arătat? */
export const areAvertizare = (d: ConsumScurt | null) => !!vazute && !!deAratat(d, vazute, false, () => "");
