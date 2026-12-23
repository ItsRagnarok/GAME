"""Sunetul unui clip din seria „Dacă lucrurile ar vorbi”: python3 sunet.py info.json iesire.wav
Vocile sunt o bolboroseală care urmează vocalele din text (sintetizată aici, nu e vocea nimănui). Muzica și efectele sunt tot făcute aici."""
import json, sys, wave, re, functools
import numpy as np
from scipy.signal import butter, sosfilt, lfilter, fftconvolve
SR = 48000; I = json.load(open(sys.argv[1])); D = I["dur"]; N = int(D * SR); BT = 60 / I["bpm"]; G = I["gen"]; FIN = I["fin"]
R = np.random.default_rng(int(I["bpm"]) * 13 + I["ton"] + 40)
def filt(x, f, t="low", o=2): return sosfilt(butter(o, np.clip(np.array(f, float), 20, SR / 2 - 300) / (SR / 2), t, output="sos"), x, axis=0)
def tt(d): return np.arange(int(d * SR)) / SR
def hz(m): return 440 * 2 ** ((m - 69) / 12)
def dz(n, d): return np.exp(-np.arange(n) / SR / d)
zg = R.standard_normal(SR * 6)
def zgm(n): i = R.integers(0, len(zg) - n - 1); return zg[i:i + n].copy()
class Pista:
    def __init__(s): s.b = np.zeros((N + SR * 4, 2))
    def pune(s, x, t, v=1.0, p=0.0):
        i = int(t * SR); x = np.asarray(x)
        if i < 0 or i >= N: return
        if x.ndim == 1: x = np.stack([x * min(1, 1 - p), x * min(1, 1 + p)], 1)
        n = min(len(x), len(s.b) - i); s.b[i:i + n] += x[:n] * v
mz, tb, fx, vo = Pista(), Pista(), Pista(), Pista()
# ---- coarde ciupite (Karplus-Strong), lemn, clopoței
@functools.lru_cache(None)
def ciup(m, d=.7, br=3800, g=.992, corp=1):
    P = SR / hz(m); L = max(2, round(P - .5)); q = (L + .5) / P; n = int(d * SR); nn = int(n * q) + 4  # perioada iese L + 1/2; apoi se acordează exact prin reeșantionare
    x = np.zeros(nn); e = filt(zg[:L + 200], br)[200:200 + L]; x[:L] = e - e.mean(); a = np.zeros(L + 2); a[0] = 1; a[L] = a[L + 1] = -g * .5
    y = lfilter([1.0], a, x); y = np.interp(np.arange(n) * q, np.arange(nn), y); y = y / (np.abs(y).max() + 1e-9)
    if corp: y = y + .35 * filt(y, [180, 420], "band")
    return y * np.minimum(1, (n - np.arange(n)) / 1500)
@functools.lru_cache(None)
def pizz(m, d=.42): y = ciup(m, d, 2300, .975); return y * dz(len(y), .16) * 1.25
@functools.lru_cache(None)
def uke(m, d=.9): return ciup(m, d, 5200, .988) * .9
@functools.lru_cache(None)
def contra(m, d=.6): t = tt(d); y = ciup(m, d, 1100, .994) * .7 + np.sin(2 * np.pi * hz(m) * t) * dz(len(t), .24) * .8; return filt(y, 1500) * np.minimum(1, (len(t) - np.arange(len(t))) / 2500)
@functools.lru_cache(None)
def marimba(m, d=.6): t = tt(d); f = hz(m); return (np.sin(2 * np.pi * f * t) * dz(len(t), .16) + .32 * np.sin(2 * np.pi * f * 3.93 * t) * dz(len(t), .035) + .1 * np.sin(2 * np.pi * f * 9.2 * t) * dz(len(t), .012)) * np.minimum(1, t / .0015)
@functools.lru_cache(None)
def glock(m, d=1.4): t = tt(d); f = hz(m); return (np.sin(2 * np.pi * f * t) * dz(len(t), .42) + .4 * np.sin(2 * np.pi * f * 2.76 * t) * dz(len(t), .16) + .18 * np.sin(2 * np.pi * f * 5.4 * t) * dz(len(t), .05)) * np.minimum(1, t / .001)
def flaut(m, d): t = tt(d); f = hz(m); v = 1 + .006 * np.sin(2 * np.pi * 5.2 * t) * np.minimum(1, t / .25); y = np.sin(2 * np.pi * np.cumsum(f * v) / SR) + .18 * np.sin(4 * np.pi * np.cumsum(f * v) / SR); return (y + filt(zgm(len(t)), [f * .9, f * 2.4], "band") * .12) * np.minimum(1, t / .05) * np.minimum(1, (d - t) / .07)
def pad(ms, d): 
    t = tt(d); y = sum(np.sin(2 * np.pi * hz(m) * t * (1 + x) + i) * (1 + .3 * np.sin(2 * np.pi * .3 * t + i)) + .25 * np.sin(4 * np.pi * hz(m) * t * (1 + x)) for i, m in enumerate(ms) for x in (-.0015, .0015)) / len(ms) / 2; return y * np.minimum(1, t / .5) * np.minimum(1, (d - t) / .6)
def kick(): t = tt(.24); return np.sin(2 * np.pi * np.cumsum(52 + 90 * np.exp(-t / .02)) / SR) * np.exp(-t / .075)
def perie(l=.12): n = int(l * SR); return filt(zgm(n), [2200, 9000], "band") * np.sin(np.pi * np.linspace(0, 1, n) ** .6) * .5
def poc(): n = int(.09 * SR); return filt(zgm(n), [700, 3600], "band") * dz(n, .016) * 1.3
def lemn(m=84): t = tt(.07); return (np.sin(2 * np.pi * hz(m) * t) + .4 * np.sin(2 * np.pi * hz(m) * 2.4 * t)) * np.exp(-t / .012)
def scut(): n = int(.07 * SR); return filt(zgm(n), 6500, "high") * dz(n, .014)
def pocnit():
    n = int(.12 * SR); y = np.zeros(n)
    for d in (0, .009, .018): i = int(d * SR); y[i:] += (filt(zgm(n), [1100, 4200], "band") * dz(n, .012))[:n - i]
    return y
# ---- armonie
T0 = 60 + I["ton"]; MAJ = [0, 2, 4, 5, 7, 9, 11]
PR = {"pizz": [[0, 4, 7], [9, 12, 16], [5, 9, 12], [7, 11, 14]], "ukulele": [[0, 4, 7, 12], [7, 11, 14, 19], [9, 12, 16, 21], [5, 9, 12, 17]], "noir": [[0, 3, 7, 10], [5, 8, 12, 15], [0, 3, 7, 10], [7, 11, 14, 17]], "noapte": [[0, 3, 7, 14], [8, 12, 15, 19], [5, 8, 12, 15], [7, 10, 14, 17]], "clopotei": [[0, 4, 7], [5, 9, 12], [7, 11, 14], [0, 4, 7]]}[G]
def jos(m):
    while m > 50: m -= 12
    while m < 38: m += 12
    return m
aF = min([e["t"] for e in I["ev"] if e["n"] in ("notif", "apel", "trimis")] or [99]); nb = int(np.ceil((D - .4) / BT))
MEL = {"pizz": [7, None, 4, 7, 9, 7, 4, None, 5, None, 9, 5, 7, 4, 2, None], "ukulele": [12, None, 11, 9, 7, None, 9, None, 12, 14, 12, None, 9, None, 7, None], "noir": [12, None, None, 10, 7, None, 6, 7, 10, None, None, 7, 5, None, 3, None], "noapte": [14, None, 12, None, 10, None, 7, None, 8, None, 10, None, 7, None, None, None], "clopotei": [12, 12, 14, 12, 17, 16, None, None, 12, 12, 14, 12, 19, 17, None, None]}[G]
for b in range(nb):
    t = b * BT
    if t > FIN + 1.6: break
    if aF - BT * 1.1 < t < aF - .02: continue  # o clipă de liniște înainte să apară Fulger
    a = PR[(b // 4) % 4]; r = jos(T0 + a[0]); q = b % 4; dp = t >= aF; hum = lambda s=.012: R.normal(0, s) * .4
    if G == "pizz":
        mz.pune(contra(r if q % 2 == 0 else r + 7 - (12 if r + 7 > 52 else 0)), t, .46); [mz.pune(pizz(T0 + x), t + BT / 2 + abs(hum()), .17, (i - 1) * .35) for i, x in enumerate(a)]
        for h in (0, 1): 
            m = MEL[(b * 2 + h) % 16]
            if m is not None and (b >= 2): mz.pune(pizz(T0 + 12 + m) if not dp else marimba(T0 + 12 + m), t + h * BT / 2, .30 if not dp else .24, .2)
        tb.pune(scut(), t + BT / 2, .12, .2); 
        if q % 2 and b > 3: tb.pune(pocnit() if dp else lemn(88), t, .3 if dp else .22)
        if dp and q in (0, 2): tb.pune(kick(), t, .5)
    elif G == "ukulele":
        for h, v in ((0, .9), (.5, .6), (.75, .5) if q % 2 else (.5, 0)):
            if v: [mz.pune(uke(T0 + x - 0), t + h * BT + i * (.011 if h != .5 else .007), .17 * v, (i - 1.5) * .2) for i, x in enumerate(a if h == 0 else a[::-1])]
        if q in (0, 2): mz.pune(contra(r if q == 0 else r + 7 - (12 if r + 7 > 52 else 0)), t, .42)
        for h in (0, 1):
            m = MEL[(b * 2 + h) % 16]
            if m is not None and dp: mz.pune(flaut(T0 + 12 + m, BT * .55), t + h * BT / 2, .12, .25)
        tb.pune(perie(.07), t + BT / 2, .2, .3); 
        if q % 2: tb.pune(pocnit(), t, .26)
    elif G == "noir":
        L = [r, r + a[1], r + a[2], r + a[3] - (0 if q < 3 else 1)]; x = L[q] if (b // 4) % 2 == 0 else L[3 - q] ; mz.pune(contra(x if x < 54 else x - 12, .7), t, .58); tb.pune(perie(.16), t, .22); tb.pune(perie(.08), t + BT * .66, .16, .2)
        if q % 2: tb.pune(scut(), t, .2); 
        if q in (1, 3): [mz.pune(marimba(T0 + x, .5), t + BT * .66, .12, (i - 1.5) * .3) for i, x in enumerate(a[1:])]
        for h in (0, 1):
            m = MEL[(b * 2 + h) % 16]
            if m is not None and b >= 2: mz.pune(pizz(T0 + 12 + m, .6) if not dp else glock(T0 + 12 + m, .9), t + h * BT * .66, .30 if not dp else .13, -.2)
    elif G == "noapte":
        if q == 0: mz.pune(pad([T0 - 12 + x for x in a], BT * 4.2), t, .17); mz.pune(contra(r, 1.2), t, .42)
        if q == 2: mz.pune(contra(r + 7 - (12 if r + 7 > 52 else 0), .8), t, .26)
        for h in (0, 1):
            m = MEL[(b * 2 + h) % 16]
            if m is not None: mz.pune(glock(T0 + 12 + m), t + h * BT / 2, .15, .25 if h else -.25)
            mz.pune(marimba(T0 + a[(b * 2 + h) % len(a)], .5), t + h * BT / 2, .13, -.2)
        if dp: tb.pune(perie(.08), t + BT / 2, .14); (q % 2 and tb.pune(lemn(80), t, .16))
    elif G == "clopotei":
        mz.pune(contra(r if q % 2 == 0 else r + 7 - (12 if r + 7 > 52 else 0)), t, .42); [mz.pune(pizz(T0 + x), t + BT / 2, .15, (i - 1) * .3) for i, x in enumerate(a)]
        for h in (0, 1):
            m = MEL[(b * 2 + h) % 16]
            if m is not None: mz.pune(glock(T0 + 12 + m, 1), t + h * BT / 2, .15, .2)
        [tb.pune(filt(zgm(int(.05 * SR)), 8000, "high") * dz(int(.05 * SR), .012), t + h * BT / 2, .16 if h else .1, .3) for h in (0, 1)]
        if dp and q % 2: tb.pune(pocnit(), t, .26)
# ---- vocile
FO = {"a": (730, 1180, 2600), "ă": (560, 1350, 2500), "â": (360, 1500, 2450), "î": (360, 1500, 2450), "e": (500, 1850, 2620), "i": (310, 2250, 3050), "o": (500, 880, 2550), "u": (340, 780, 2350), "y": (310, 2250, 3050)}
def voce(txt, f0, k, vit, rag=0, st=""):
    tx = txt.lower(); S = [(m.group(), tx[max(0, m.start() - 1):m.start()], m.start()) for m in re.finditer(r"[aăâeiîouy]+", tx)]; n = int(vit * SR); out = np.zeros(n * len(S) + int(.12 * SR)); tare = tx.rstrip().endswith("!"); intr = "?" in tx; ns = len(S)
    if not ns: return out
    f0 = f0 * (1.22 if tare else 1) * {"trist": .93, "plat": .9, "nervos": 1.08, "mirat": 1.15}.get(st, 1)
    for i, (v, c, _) in enumerate(S):
        u = i / max(1, ns - 1); L = n + int(.03 * SR); t = np.arange(L) / SR; x = t / (L / SR)
        p = f0 * (1 + .13 * np.sin(u * 5.1 + 1) + R.normal(0, .045)) * (1 - .14 * u) * (1 + (.42 * max(0, u - .72) / .28 if intr else 0) * (1 if not tare else .6)); pc = p * (1 + (.07 if i % 2 == 0 else -.03) * (1 - x) + .012 * np.sin(2 * np.pi * 6 * t)); ph = np.cumsum(pc) / SR
        src = 2 * (ph % 1) - 1; src = filt(src, 3400 * k) * .8 + zgm(L) * .035
        if rag: src = np.tanh(src * 2.2) * (1 + .5 * np.sign(np.sin(2 * np.pi * ph / 2)))
        def fmt(ch): a, b, d = (q * k for q in FO[ch]); return filt(src, [a * .86, a * 1.16], "band") * 1.0 + filt(src, [b * .92, b * 1.09], "band") * .75 + filt(src, [d * .94, d * 1.07], "band") * .4
        y = fmt(v[-1]) if len(v) == 1 else fmt(v[0]) * (1 - x) ** 1.4 + fmt(v[-1]) * x
        e = np.minimum(1, t / .014) * np.minimum(1, (L / SR - t) / .038) * (.82 + .18 * np.sin(np.pi * x)); y = y * e * (1.25 if tare else 1)
        if c and c in "sșzjțcfhxvșţ": q = int(min(.045, vit * .4) * SR); b = {"s": (4500, 9000), "z": (3800, 8000), "ț": (4200, 9000), "ș": (2300, 6000), "j": (2000, 5500), "c": (1800, 5000)}.get(c, (1500, 7000)); y[:q] = y[:q] * .3 + filt(zgm(q), b, "band") * np.sin(np.pi * np.linspace(0, 1, q)) * .22
        elif c and c in "ptkbdgq": q = int(.012 * SR); y[:q] *= 0; w = int(.012 * SR); y[q:q + w] += filt(zgm(w), [700, 5000], "band") * dz(w, .003) * .5
        elif c and c in "mnlr": q = int(.03 * SR); y[:q] *= np.linspace(.35, 1, q)
        j = i * n; out[j:j + L] += y[:len(out) - j]
    out /= np.abs(out).max() + 1e-9; return np.tanh(out * 1.5) * .8
vb = np.zeros(N + SR * 4)
# ---- efecte
def s_wush(d=.34): n = int(d * SR); u = np.linspace(0, 1, n); return (filt(zgm(n), [300, 1500], "band") * (1 - u) + filt(zgm(n), [1700, 7000], "band") * u) * np.sin(np.pi * u) ** 1.5
def s_pop(a=380, b=880): t = tt(.11); return np.sin(2 * np.pi * np.cumsum(a + (b - a) * np.minimum(1, t / .035)) / SR) * np.exp(-t / .03) * np.minimum(1, t / .002)
def s_pas(): return np.pad(kick() * .9, (0, 0)) + np.pad(poc() * .5, (0, int(.24 * SR) - int(.09 * SR)))
def seq(ms, p, f=glock, d=.8): y = np.zeros(int((p * len(ms) + d) * SR)); [y.__setitem__(slice(int(i * p * SR), int(i * p * SR) + int(d * SR)), y[int(i * p * SR):int(i * p * SR) + int(d * SR)] + f(m, d)) for i, m in enumerate(ms)]; return y
def s_apa(): 
    y = filt(zgm(int(1.3 * SR)), [900, 5000], "band") * .16 * np.minimum(1, (1.3 - tt(1.3)) / .3)
    for i in range(34): j = int(R.random() * 1.15 * SR); q = s_pop(500 + R.random() * 700, 1100 + R.random() * 1100) * (.25 + .4 * R.random()); y[j:j + len(q)] += q[:len(y) - j]
    return y
def s_usa(): t = tt(.55); return filt(zgm(len(t)), [200, 1200], "band") * np.exp(-t / .05) * .9 + np.sin(2 * np.pi * np.cumsum(240 + 130 * t + 30 * np.sin(2 * np.pi * 21 * t)) / SR) * np.sin(np.pi * t / .55) ** 2 * .16
def s_motor(): t = tt(1.0); y = np.tanh(3 * np.sin(2 * np.pi * np.cumsum(38 + 7 * np.sin(2 * np.pi * 5 * t)) / SR)) * (.7 + .3 * np.sign(np.sin(2 * np.pi * 13 * t))); return (filt(y, 420) + filt(zgm(len(t)), [300, 900], "band") * .3 * (np.sin(2 * np.pi * 13 * t) > .3)) * np.minimum(1, t / .05) * np.minimum(1, (1 - t) / .2)
def s_ceas(): t = tt(1.35); am = np.abs(np.sin(2 * np.pi * 14 * t)) ** .5; return (np.sin(2 * np.pi * 2093 * t) + .7 * np.sin(2 * np.pi * 2790 * t) + .5 * np.sin(2 * np.pi * 4170 * t) + .3 * np.sin(2 * np.pi * 5610 * t)) * am * np.minimum(1, t / .01) * np.minimum(1, (1.35 - t) / .25) * .4
def s_tunet(): t = tt(2.4); return filt(zgm(len(t)), 240, o=3) * (np.exp(-t / .5) + .5 * np.exp(-((t - .5) / .22) ** 2) + .4 * np.exp(-((t - 1.1) / .3) ** 2)) * 4
def s_ploaie(): t = tt(3.9); return filt(zgm(len(t)), [1200, 8000], "band") * np.minimum(1, t / .5) * np.minimum(1, (3.9 - t) / .5) * .5
def s_hartie(): n = int(.3 * SR); return filt(zgm(n), [1800, 8500], "band") * np.sin(np.pi * np.linspace(0, 1, n)) * (.3 + np.repeat(R.random(n // 220 + 1), 220)[:n])
def s_poza(): y = np.zeros(int(.3 * SR)); [y.__setitem__(slice(i, i + 2400), y[i:i + 2400] + filt(zgm(2400), [900, 6500], "band") * dz(2400, .012)) for i in (0, int(.075 * SR))]; return y
def s_micro(): t = tt(1.9); return (np.sin(2 * np.pi * 100 * t) + .5 * np.sin(2 * np.pi * 200 * t) + .25 * np.sin(2 * np.pi * 300 * t) + filt(zgm(len(t)), [200, 900], "band") * .3) * np.minimum(1, t / .08) * np.minimum(1, (1.9 - t) / .06) * .5
def s_greieri(): t = tt(.62); return np.sin(2 * np.pi * 4350 * t) * (np.sin(2 * np.pi * 27 * t) > 0) * (np.sin(2 * np.pi * 3.3 * t) > -.2) * np.minimum(1, t / .03) * np.minimum(1, (.62 - t) / .06)
def s_scrie(): 
    y = np.zeros(int(1.0 * SR)); 
    for i in range(7): j = int((i * .13 + R.random() * .03) * SR); n = int((.06 + R.random() * .05) * SR); y[j:j + n] += (filt(zgm(n), [2500, 7500], "band") * np.sin(np.pi * np.linspace(0, 1, n)))[:len(y) - j]
    return y
def s_banda(): t = tt(.42); return filt(zgm(len(t)), [1500, 7500], "band") * (.4 + .6 * (np.sin(2 * np.pi * np.cumsum(60 + 160 * t) / SR) > 0)) * np.minimum(1, t / .02) * np.minimum(1, (.42 - t) / .05)
def s_creste(): t = tt(.5); return np.sin(2 * np.pi * np.cumsum(260 * 2 ** (t * 3)) / SR) * np.sin(np.pi * t / .5) * (1 + .3 * np.sin(2 * np.pi * 17 * t)) * .6
def s_roata(): 
    y = np.zeros(int(1.5 * SR)); p = 0.0; i = 0
    while p < 1.4: j = int(p * SR); q = lemn(96); y[j:j + len(q)] += q[:len(y) - j] * .7; p += max(.035, .15 - i * .009); i += 1
    return y
def s_bubuie(): t = tt(.7); return (filt(zgm(len(t)), [90, 420], "band") * (1 + np.sin(2 * np.pi * 7 * t)) * 1.4 + np.sin(2 * np.pi * 56 * t) * .5) * np.sin(np.pi * t / .7)
def s_oftat(): t = tt(.55); return filt(zgm(len(t)), [500, 1900], "band") * np.sin(np.pi * (t / .55) ** .7) * .7
def s_apel(): return np.concatenate([seq([T1 + 4, T1 + 11, T1 + 16, T1 + 11], .1, marimba, .35), np.zeros(int(.1 * SR)), seq([T1 + 4, T1 + 11, T1 + 16, T1 + 11], .1, marimba, .35)])
T1 = T0 + 12
SFX = {"wush": (s_wush, .32), "aluneca": (lambda: s_wush(.26), .26), "bula": (lambda: s_pop(300 + R.random() * 90, 620), .20), "trimis": (lambda: seq([T1 + 7, T1 + 12], .055, marimba, .25), .30), "primit": (lambda: seq([T1 + 12, T1 + 7], .065, marimba, .3), .30), "notif": (lambda: seq([T1 + 12, T1 + 16, T1 + 19], .075), .24), "apel": (s_apel, .42), "pas": (s_pas, .5), "final": (lambda: seq([T1, T1 + (3 if G in ("noir", "noapte") else 4), T1 + 7, T1 + 12], .05, glock, 1.5), .24),
       "apa": (s_apa, .8), "sclipici": (lambda: seq([T1 + 12, T1 + 16, T1 + 19, T1 + 24], .05, glock, .7), .16), "usa": (s_usa, .5), "poza": (s_poza, .7), "motor": (s_motor, .45), "tic": (lambda: lemn(91), .3), "banda": (s_banda, .4), "ceas": (s_ceas, .30), "slip": (lambda: np.concatenate([poc() * .9 + kick()[:int(.09 * SR)] * .6]), .6), "bubuie": (s_bubuie, .4), "bubuit": (s_tunet, .5), "ploaie": (s_ploaie, .30), "deschide": (lambda: np.concatenate([s_wush(.16), s_pop(180, 420) * 1.4]), .6), "hartie": (s_hartie, .42), "micro": (s_micro, .22), "ding": (lambda: glock(88, 1.4), .3), "pasi": (lambda: np.concatenate([np.concatenate([filt(kick(), 220) * (.5 + .1 * i), np.zeros(int(.14 * SR))]) for i in range(4)]), .5), "sertar": (lambda: np.concatenate([filt(zgm(int(.28 * SR)), [250, 1400], "band") * np.linspace(.3, 1, int(.28 * SR)) * .5, poc()]), .5), "oftat": (s_oftat, .3), "creste": (s_creste, .3), "foșnet": (s_hartie, .3), "scrie": (s_scrie, .34), "greieri": (s_greieri, .11), "zboara": (lambda: s_wush(.3), .42), "roata": (s_roata, .3), "capac": (lambda: s_pop(220, 700), .6), "bec": (lambda: np.concatenate([poc() * 1.2, np.sin(2 * np.pi * 100 * tt(.18)) * np.exp(-tt(.18) / .07) * .3]), .55)}
for e in I["ev"]:
    if e["n"] == "zice":
        c = I["voci"][e["cine"]]; y = voce(e["x"], c["f"], c["k"], e["vit"], c.get("r", 0), e.get("st") or ""); vo.pune(y, e["t"], .62, -.08 if e["cine"] == "a" else .1); i = int(e["t"] * SR); vb[i:i + len(y)] = 1
    else: f, v = SFX[e["n"]]; fx.pune(f(), e["t"], v * (e.get("v") or 1))
# ---- mixaj
def reverb(x, d, cl): n = int(d * SR); ir = np.stack([R.standard_normal(n), R.standard_normal(n)], 1) * np.exp(-np.arange(n) / SR / (d * .2))[:, None]; ir = filt(ir, cl); ir /= np.sqrt((ir ** 2).sum(0)); return np.stack([fftconvolve(x[:, c], ir[:, c])[:len(x)] for c in (0, 1)], 1)
k = int(.16 * SR); dk = 1 - .48 * np.convolve(vb, np.ones(k) / k, "same"); mu = mz.b + tb.b; mu = mu * dk[:, None]; en = np.interp(np.arange(len(mu)) / SR, [0, FIN + 1.3, FIN + 2.2, D], [1, 1, .75, .6])[:, None]
mu = mu * {"pizz": .74, "noir": .68, "clopotei": .8}.get(G, 1)
y = mu * en * .92 + reverb(mz.b * dk[:, None], .9, 5000) * .17 + fx.b * .85 + reverb(fx.b, .8, 6000) * .08 + vo.b * 1.05 + reverb(vo.b, .35, 5000) * .07
y = filt(y, 40, "high"); y = np.tanh(y * 1.1 / max(.6, np.percentile(np.abs(y), 99.9)))[:N]; f = int(.35 * SR); y[-f:] *= np.linspace(1, 0, f)[:, None] ** 1.3; y /= np.abs(y).max() / .89
if len(sys.argv) > 3:  # verificare: vocea față de muzică, cât vorbește
    q = vb[:N] > 0; r = lambda x: 20 * np.log10(np.sqrt((x[:N][q] ** 2).mean()) + 1e-9); print(sys.argv[1].split("-")[-1][:-5].ljust(12), "voce", round(r(vo.b * 1.05), 1), "muzică", round(r(mu * .92), 1), "→", round(r(vo.b * 1.05) - r(mu * .92), 1), "dB")
w = wave.open(sys.argv[2], "wb"); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((y * 32767).astype(np.int16).tobytes()); w.close()
