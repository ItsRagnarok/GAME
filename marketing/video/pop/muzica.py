"""Coloana sonoră a unui clip: python3 muzica.py info.json iesire.wav
Ritm, bas și acorduri făcute aici (fără nimic cu drepturi), plus sunetele din clip, pe aceiași timpi. Vine din motor.html (window.INFO)."""
import json, sys, wave, os
import numpy as np
from scipy.signal import butter, sosfilt, fftconvolve
SR = 48000
I = json.load(open(sys.argv[1])); D = I["dur"]; N = int(D * SR); BT = 60 / I["bpm"]; G = I["gen"]; TR = I["trasnet"]; FIN = I["fin"]
AICI = os.path.dirname(os.path.abspath(__file__)); APP = os.path.join(AICI, "../../../nativ/assets/sunete")
R = np.random.default_rng(int(I["bpm"] * 100 + I["ton"] * 7 + 50))
def filt(x, f, t="low", o=2):
    f = np.clip(np.array(f, float), 20, SR / 2 - 200); return sosfilt(butter(o, f / (SR / 2), t, output="sos"), x, axis=0)
def tt(d): return np.arange(int(d * SR)) / SR
def env(n, a, d, p=1.0):
    t = np.arange(n) / SR; return np.minimum(1, t / max(a, 1e-4)) * np.exp(-np.maximum(0, t - a) / d) * p
def hz(m): return 440 * 2 ** ((m - 69) / 12)
def saw(f, d, det=0.0):
    t = tt(d); y = np.zeros(len(t)); K = min(40, int(13000 / f))
    for k in range(1, K + 1): y += np.sin(2 * np.pi * f * (1 + det) * k * t + k * .7) / k
    return y * .55
def sin(f, d): return np.sin(2 * np.pi * f * tt(d))
class Pista:
    def __init__(s): s.b = np.zeros((N + SR * 3, 2))
    def pune(s, x, t, v=1.0, p=0.0):
        i = int(t * SR); x = np.asarray(x)
        if i < 0: x = x[-i:]; i = 0
        if i >= N: return
        if x.ndim == 1: x = np.stack([x * min(1, 1 - p), x * min(1, 1 + p)], 1)
        n = min(len(x), len(s.b) - i); s.b[i:i + n] += x[:n] * v
tobe, bas, arm, mel, sfx, voce = (Pista() for _ in range(6))
zg = R.standard_normal(SR * 4)
# ---- instrumente
def kick(v=1.0, jos=44, dur=.34):
    t = tt(dur); f = jos + 120 * np.exp(-t / .028) + 260 * np.exp(-t / .006); y = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / (dur * .36)); y += .25 * filt(zg[:len(t)], 3500, "high") * np.exp(-t / .004); return np.tanh(y * 1.6) * v
def clap():
    n = int(.26 * SR); y = np.zeros(n); b = filt(zg[SR:SR + n], [900, 5200], "band")
    for d in (0, .011, .022): i = int(d * SR); y[i:] += b[:n - i] * np.exp(-np.arange(n - i) / SR / .009)
    y += b * np.exp(-np.arange(n) / SR / .07) * .7; return y * 1.5
def snare(): 
    n = int(.24 * SR); return (sin(185, .24)[:n] * env(n, .001, .05) * .8 + filt(zg[:n], 1800, "high") * env(n, .001, .075) * .7)
def hat(l=.03): n = int(max(.08, l * 5) * SR); return filt(zg[2 * SR:2 * SR + n], 7800, "high", 4) * env(n, .0008, l)
def shaker(): n = int(.09 * SR); return filt(zg[:n], [5000, 11000], "band") * np.sin(np.pi * np.arange(n) / n) ** 2 * .7
def rim(): n = int(.06 * SR); return (sin(1700, .06) + .6 * sin(820, .06)) * env(n, .0005, .012)
def sub(m, d, v=1.0):
    n = int(d * SR); f = hz(m); y = np.sin(2 * np.pi * f * tt(d)) + .34 * np.sin(4 * np.pi * f * tt(d)) + .12 * np.sin(6 * np.pi * f * tt(d)); e = np.minimum(1, np.arange(n) / 240) * np.minimum(1, (n - np.arange(n)) / 1400); return np.tanh(y * 1.25) * e * v
def b808(m, d, din=None):
    t = tt(d); f0 = hz(m); f = np.full(len(t), f0) + (f0 * .6) * np.exp(-t / .018)
    if din: f *= 2 ** ((din - m) / 12 * np.exp(-t / .06))
    y = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / (d * .75)); return np.tanh(y * 2.4) * .8 * np.minimum(1, (len(t) - np.arange(len(t))) / 900)
def basp(m, d):
    y = saw(hz(m), d) + .5 * sub(m, d); n = len(y); a = filt(y, 1500); b = filt(y, 330); e = np.exp(-np.arange(n) / SR / .06); return np.tanh((a * e + b * (1 - e)) * 1.3) * np.minimum(1, (n - np.arange(n)) / 700)
def ciup(m, d=.45, lum=2600):
    y = saw(hz(m), d) * .6 + saw(hz(m), d, .006) * .5; n = len(y); a = filt(y, lum); b = filt(y, 620); e = np.exp(-np.arange(n) / SR / .055); return (a * e + b * (1 - e)) * env(n, .002, d * .34)
def ep(m, d=1.4):
    t = tt(d); f = hz(m); return (np.sin(2 * np.pi * f * t + 1.5 * np.exp(-t / .28) * np.sin(2 * np.pi * f * 2 * t) + .5 * np.exp(-t / .03) * np.sin(2 * np.pi * f * 14 * t))) * env(len(t), .003, d * .42)
def clopot(m, d=1.6): t = tt(d); f = hz(m); return np.sin(2 * np.pi * f * t + 2.2 * np.exp(-t / .3) * np.sin(2 * np.pi * f * 3.01 * t)) * env(len(t), .002, d * .28)
def talanga(m, d=.28):
    t = tt(d); f = hz(m); y = np.sign(np.sin(2 * np.pi * f * t)) + np.sign(np.sin(2 * np.pi * f * 1.503 * t)); return filt(filt(y, 5200), 480, "high") * env(len(t), .001, .09) * .5
def pad(ms, d, lum=1000):
    y = sum(saw(hz(m), d, x) for m in ms for x in (-.004, .0, .005)) / (len(ms) * 1.8); n = len(y); return filt(y, lum) * np.minimum(1, np.arange(n) / (.18 * SR)) * np.minimum(1, (n - np.arange(n)) / (.2 * SR))
def reverb(x, d=1.5, cl=4200):
    n = int(d * SR); ir = np.stack([R.standard_normal(n), R.standard_normal(n)], 1) * np.exp(-np.arange(n) / SR / (d * .22))[:, None]; ir = filt(ir, cl); ir /= np.sqrt((ir ** 2).sum(0)); return np.stack([fftconvolve(x[:, c], ir[:, c])[:len(x)] for c in (0, 1)], 1)
# ---- armonie: patru acorduri, câte patru bătăi
T0 = 57 + I["ton"] if I["ton"] > -4 else 69 + I["ton"] - 7
AC = {"house": [[0, 3, 7, 10], [8, 12, 15, 19], [3, 7, 10, 14], [10, 14, 17, 21]], "funk": [[0, 3, 7, 10], [5, 8, 12, 15], [10, 14, 17, 20], [3, 7, 10, 14]], "lofi": [[0, 4, 7, 11], [9, 12, 16, 19], [2, 5, 9, 12], [7, 11, 14, 17]],
      "trap": [[0, 3, 7], [0, 3, 8], [-2, 3, 7], [-4, 0, 3]], "tensiune": [[0, 7, 12], [0, 8, 12], [-2, 5, 10], [-4, 3, 8]], "noapte": [[0, 3, 7, 14], [-4, 3, 7, 12], [-7, 0, 3, 8], [-2, 2, 5, 12]]}[G]
def jos(m):  # rădăcina, coborâtă în zona basului
    while m > 45: m -= 12
    while m < 33: m += 12
    return m
nb = int(np.ceil(D / BT)); bT = TR / BT; bF = FIN / BT
def faza(b):
    """0 = povestea, 1 = pauza de la trăsnet, 2 = partea cu Fulger, 3 = finalul"""
    return 0 if b < bT - 1e-6 else 1 if b < bT + 1.9 else 2 if b < bF - 1e-6 else 3
kicks = []
def K(b, v=1.0, **k): tobe.pune(kick(**k), b * BT, .95 * v); kicks.append((b * BT, v))
for b in range(nb):
    f = faza(b)
    if f == 1: continue
    a = AC[(b // 4) % 4]; r = jos(T0 + a[0]); plin = f >= 2; t = b * BT; ultim = f == 0 and b >= bT - 1; q = b % 4
    if ultim: continue  # o bătaie de liniște înainte de trăsnet
    if G == "house":
        K(b); tobe.pune(hat(.045), t + BT / 2, .30, .15); 
        if plin or b > 3: [tobe.pune(hat(.016), t + BT * x, .13, -.2) for x in (.25, .75)]
        if q % 2: tobe.pune(clap(), t, .34)
        for x in ((.5, .75) if q != 3 else (.5, .75, 0)): bas.pune(basp(r, BT * .23), t + x * BT, .42)
        if plin or b >= 2:
            for x in {0: (.0, .75), 1: (.5,), 2: (.25,), 3: (.0, .5)}[q]:
                for i, m in enumerate(a): arm.pune(ciup(T0 + m, .4, 2200 if not plin else 3600), t + x * BT, .115, (i - 1.5) * .28)
        if plin and q in (0, 2, 3): mel.pune(clopot(T0 + 12 + a[(b * 3) % 4], 1.1), t + (.5 if q == 3 else 0) * BT, .085, .25)
    elif G == "funk":
        if q == 0: K(b); K(b + .75, .6)
        if q == 2: K(b + .5)
        if q % 2: tobe.pune(clap(), t, .33); tobe.pune(snare(), t, .16)
        for x in (0, .25, .5, .75): tobe.pune(shaker(), t + x * BT, .32 if x == .5 else .18, .2)
        lin = {0: [(0, 0, .4), (.75, 12, .2)], 1: [(.5, 7, .3)], 2: [(0, 0, .3), (.5, 10, .22), (.75, 12, .2)], 3: [(.25, 7, .22), (.5, 5, .22), (.75, 3, .22)]}[q]
        for x, s, l in lin: bas.pune(basp(r + s, BT * l * 1.3), t + x * BT, .5)
        if plin or b >= 3:
            for x in {0: (.5,), 1: (.25, .75), 2: (.75,), 3: (.25,)}[q]:
                for i, m in enumerate(a): arm.pune(ciup(T0 + m, .2, 4200), t + x * BT, .12, (i - 1.5) * .3)
        if plin: mel.pune(ciup(T0 + 12 + [0, 3, 7, 10, 7, 5, 3, 0][b % 8], .5, 5200), t + (.5 if b % 2 else 0) * BT, .16, -.2)
    elif G == "lofi":
        sw = .58
        if q == 0: K(b, .85, jos=50, dur=.26); K(b + 1 + sw, .5, jos=50, dur=.22)
        if q == 2: K(b + sw, .7, jos=50, dur=.26)
        if q % 2: tobe.pune(filt(snare(), 5200), t + .012, .52); tobe.pune(rim(), t + .012, .12)
        tobe.pune(hat(.02), t, .13, .2); tobe.pune(hat(.014), t + sw * BT, .10, .2)
        if q == 0: [arm.pune(ep(T0 + m, BT * 3.6), t + i * .014, .13, (i - 1.5) * .22) for i, m in enumerate(a)]; bas.pune(filt(sub(r, BT * 1.7), 700), t, .5)
        if q == 2: bas.pune(filt(sub(r + 7, BT * .9), 700), t + sw * BT, .42); [arm.pune(ep(T0 + m, BT * 1.4), t + sw * BT, .07, (i - 1.5) * .22) for i, m in enumerate(a[1:])]
        if plin or b % 8 > 4: mel.pune(ep(T0 + 12 + [a[2], a[3], a[1], a[0], a[2], a[1]][b % 6], .8), t + (sw if b % 3 == 1 else 0) * BT, .12, .3)
    elif G == "trap":
        h = b % 8
        if h in (0, 5): K(b, 1, jos=40); bas.pune(b808(r, BT * 1.9), t, .62)
        if h == 3: K(b + .5, .8, jos=40); bas.pune(b808(r, BT, r + 7), t + BT * .5, .5)
        if h == 4: tobe.pune(clap(), t, .5); tobe.pune(snare(), t, .2)
        rol = 8 if h == 7 or (plin and h == 3) else 2
        for x in range(rol): tobe.pune(hat(.013), t + x * BT / rol, .17 if x % 2 == 0 else .11, .25 - .06 * x)
        m = [0, 0, 7, 3, 0, 8, 7, 3][h] + a[0] * 0
        if plin or b >= 1: mel.pune(talanga(T0 + 12 + m), t, .17 if plin else .11, -.15); 
        if plin and h % 2: mel.pune(talanga(T0 + 12 + m), t + BT / 2, .10, .2)
        if b % 4 == 0: arm.pune(pad([T0 + x for x in a], BT * 4, 800), t, .17)
    elif G == "tensiune":
        if not plin:
            for x in (0, .5): tobe.pune(rim(), t + x * BT, .22 if x == 0 else .12, .3 if x else -.3)
            K(b, .75 if q % 2 == 0 else .0, jos=42) if q % 2 == 0 else None
            for x in (0, .25, .5, .75): bas.pune(basp(jos(T0), BT * .17), t + x * BT, .24 + .16 * b / max(1, bT))
            if b % 4 == 0: arm.pune(pad([T0 + x for x in a], BT * 4, 500 + 1500 * b / max(1, bT)), t, .17)
        else:
            K(b); tobe.pune(hat(.04), t + BT / 2, .26, .15)
            if q % 2: tobe.pune(clap(), t, .33)
            for x in (.5, .75): bas.pune(basp(r, BT * .24), t + x * BT, .42)
            if q in (0, 2): [arm.pune(ciup(T0 + m, .5, 3400), t + (.75 if q == 2 else 0) * BT, .14, (i - 1) * .3) for i, m in enumerate(a)]
            mel.pune(clopot(T0 + 12 + a[(b * 2) % 3], .9), t + .5 * BT, .07, .3)
    elif G == "noapte":
        if b % 4 == 0: arm.pune(pad([T0 + x for x in a], BT * 4.1, 720 if not plin else 1000), t, .22); bas.pune(sub(jos(T0 + a[0]), BT * 3.4), t, .40)
        if q == 0: K(b, .7, jos=46)
        if q == 2: tobe.pune(filt(rim(), 3000), t, .34); 
        if plin and q == 3: K(b + .5, .45, jos=46)
        for x in (0, .5): tobe.pune(hat(.012), t + x * BT, .08, .25)
        mel.pune(ep(T0 + 12 + [a[2], a[1], a[3 % len(a)], a[1]][q], 1.3), t + (.5 if q == 1 else 0) * BT, .15 if plin else .11, -.25 if q % 2 else .25)
# creștere spre trăsnet
n = int(min(2.2, TR * .4) * SR); u = np.linspace(0, 1, n); sf = zg[:n] * u ** 2.6; sfx.pune(filt(sf, 1200, "high") * .5, TR - n / SR - BT * .15, .34); 
f = hz(T0) * 2 ** (u * 2); sfx.pune(np.sin(2 * np.pi * np.cumsum(f) / SR) * u ** 2 * .3, TR - n / SR - BT * .15, .3)
# ---- sunetele din clip
def wavf(p):
    w = wave.open(os.path.join(APP, p)); x = np.frombuffer(w.readframes(w.getnframes()), np.int16).reshape(-1, w.getnchannels()).astype(float) / 32768; r = w.getframerate(); m = len(x); q = np.arange(int(m * SR / r)) * r / SR
    x = np.stack([np.interp(q, np.arange(m), x[:, min(c, x.shape[1] - 1)]) for c in (0, 1)], 1); return x / max(.05, np.abs(x).max())
def nota(m, d, v=1): return clopot(m, d) * v
def s_wush(d=.34, f0=400, f1=5200):
    n = int(d * SR); u = np.linspace(0, 1, n); a = filt(zg[:n], [300, 1400], "band"); b = filt(zg[:n], [1800, 7500], "band"); return (a * (1 - u) + b * u) * np.sin(np.pi * u) ** 1.6
def s_pumn(): return np.tanh(kick(1, 38, .42) * 1.4) + np.pad(filt(zg[:int(.09 * SR)], [300, 2600], "band") * env(int(.09 * SR), .001, .02) * .8, (0, int(.42 * SR) - int(.09 * SR)))
def s_pop(): t = tt(.12); return np.sin(2 * np.pi * np.cumsum(420 + 900 * np.minimum(1, t / .035)) / SR) * env(len(t), .002, .03)
def s_tasta(): n = int(.05 * SR); i = R.integers(0, SR); return filt(zg[i:i + n], [1500 + R.integers(0, 1200), 7000], "band") * env(n, .0005, .007) + .3 * sin(190 + R.integers(0, 60), .05) * env(n, .001, .01)
def s_tic(): n = int(.05 * SR); return (sin(2400, .05) * .6 + filt(zg[:n], 5000, "high") * .5) * env(n, .0004, .006)
def s_hartie(): n = int(.42 * SR); u = np.linspace(0, 1, n); cr = np.repeat(R.random(n // 240 + 1), 240)[:n]; return filt(zg[:n], [1800, 9000], "band") * np.sin(np.pi * u) * (.3 + cr) * .8
def s_poza(): a = np.zeros(int(.3 * SR)); [a.__setitem__(slice(i, i + 2400), a[i:i + 2400] + filt(zg[k:k + 2400], [900, 6500], "band") * env(2400, .0005, .012)) for k, i in ((0, 0), (5000, int(.075 * SR)))]; return a
def s_suna():
    y = np.zeros(int(1.5 * SR))
    for s, m in ((0, 76), (.11, 83), (.22, 88), (.33, 83), (.66, 76), (.77, 83), (.88, 88), (.99, 83)): i = int(s * SR); q = clopot(m, .42) * .6 + sin(hz(m), .42) * env(int(.42 * SR), .003, .1) * .4; y[i:i + len(q)] += q[:len(y) - i]
    return y
def acord(ms, d, pas=.0, f=clopot):
    y = np.zeros(int((d + pas * len(ms)) * SR) + 10)
    for i, m in enumerate(ms): q = f(m, d); j = int(i * pas * SR); y[j:j + len(q)] += q
    return y
B12 = T0 + 12
SFX = {"wush": (s_wush, .30), "zig": (lambda: np.concatenate([s_wush(.4)[:int(.4 * SR)]]), .42), "pumn": (s_pumn, .62), "bum": (lambda: kick(1, 48, .22), .30), "pop": (s_pop, .34), "tasta": (s_tasta, .42), "tic": (s_tic, .34), "hartie": (s_hartie, .42), "poza": (s_poza, .75),
       "click": (lambda: np.concatenate([s_tic(), s_tasta()]), .55), "trimis": (lambda: acord([B12 + 7, B12 + 12], .22, .05), .22), "primit": (lambda: acord([B12 + 12, B12 + 7], .26, .06), .20), "bifat": (lambda: acord([B12 + 12, B12 + 16], .2, .045), .16), "gata": (lambda: acord([B12, B12 + 7, B12 + 12], .5, .06), .24),
       "notif": (lambda: acord([B12 + 12, B12 + 19, B12 + 24], .8, .075), .30), "suna": (s_suna, .34), "final": (lambda: acord([B12, B12 + 4 if G == "lofi" else B12 + 3, B12 + 7, B12 + 12], 1.4, .03), .26)}
for e in I["ev"]:
    if e["n"] == "trasnet":
        x = wavf("trasnet.wav"); sfx.pune(x, e["t"], .85); sfx.pune(wavf("bubuit.wav"), e["t"] + .05, .8); sfx.pune(wavf("scanteie-mare.wav"), e["t"] + .34, .5, -.3); sfx.pune(wavf("scanteie-mica.wav"), e["t"] + .66, .45, .3)
        t = tt(1.3); sfx.pune(np.tanh(np.sin(2 * np.pi * np.cumsum(34 + 60 * np.exp(-t / .12)) / SR) * 1.8) * np.exp(-t / .42), e["t"], .75); continue
    f, v = SFX[e["n"]]; sfx.pune(f(), e["t"], v * e["v"] , e.get("p", 0))
# ---- vocea (doar la clipul cu apelul): înregistrarea pe care o aveam deja
if I.get("voce"):
    import subprocess
    p, t = I["voce"]; raw = subprocess.run(["ffmpeg", "-v", "error", "-i", os.path.join(AICI, p), "-f", "f32le", "-ac", "1", "-ar", str(SR), "-"], capture_output=True, check=True).stdout
    v = np.frombuffer(raw, np.float32).astype(float); v /= np.abs(v).max(); voce.pune(v, t, .95); vt, vd = t, len(v) / SR
# ---- mixaj
duck = np.ones(N + SR * 3)
for t, v in kicks: i = int(t * SR); n = int(.2 * SR); duck[i:i + n] = np.minimum(duck[i:i + n], 1 - .62 * v * (1 - np.linspace(0, 1, n)) ** 1.5)
d = duck[:, None]; tot = tobe.b * .80 + bas.b * d * .84
# pe telefon basul abia se aude: melodia și acordurile duc piesa
MIJ = {"house": 2.4, "funk": 2.3, "tensiune": 2.3, "trap": 2.1, "lofi": 1.3, "noapte": 1.35}[G]
am = (arm.b * d + mel.b * (1 - (1 - d) * .5)) * MIJ; tot += am + reverb(am, 1.7 if G in ("noapte", "lofi") else 1.2) * .30 + reverb(tobe.b * .5, .5, 6000) * .10
muz = tot
if I.get("voce"):
    g = np.ones(len(muz)); a, b = int((vt - .25) * SR), int((vt + vd + .1) * SR); g[a:b] = .30; k = int(.12 * SR); g = np.convolve(g, np.ones(k) / k, "same"); muz = muz * g[:, None]
if G == "lofi": 
    pr = np.zeros(len(muz)); ix = R.integers(0, len(pr), 260); pr[ix] = R.random(260) * .35; muz = muz + (filt(pr, 4200)[:, None] + filt(R.standard_normal(len(muz)), [900, 5000], "band")[:, None] * .0035)
y = muz * .72 + sfx.b * .80 + reverb(sfx.b, 1.0) * .10 + voce.b * .95 + reverb(voce.b, .4) * .05
y = filt(y, 28, "high"); y = np.tanh(y * 1.05 / max(.7, np.percentile(np.abs(y), 99.9)) * .95)
y = y[:N]; f = int(.09 * SR); y[-f:] *= np.linspace(1, 0, f)[:, None] ** 1.5; y[:96] *= np.linspace(0, 1, 96)[:, None]; y /= max(1e-6, np.abs(y).max()) / .89
w = wave.open(sys.argv[2], "wb"); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((y * 32767).astype(np.int16).tobytes()); w.close()
