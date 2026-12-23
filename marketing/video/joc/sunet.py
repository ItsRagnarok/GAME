"""Sunetul clipurilor cu pixeli: python3 sunet.py info.json iesire.wav. Tot ce se aude (unde pătrate, triunghi, zgomot) e făcut aici."""
import json, sys, wave
import numpy as np
from scipy.signal import butter, sosfilt
SR = 48000; I = json.load(open(sys.argv[1])); D = I["dur"]; N = int(D * SR); S16 = 60 / I["bpm"] / 4; TR, FIN = I["tr"], I["fin"]; MUT = I["mut"]
R = np.random.default_rng(7)
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
tt = lambda d: np.arange(int(d * SR)) / SR
def filt(x, f, t="low", o=2): return sosfilt(butter(o, np.array(f, float) / (SR / 2), t, output="sos"), x, axis=0)
def puls(f, n, duty=.5):
    """Undă pătrată fără fâșâit (colțurile rotunjite pe un eșantion)."""
    dt = np.broadcast_to(np.asarray(f, float) / SR, n); p = np.cumsum(dt) % 1; y = np.where(p < duty, 1.0, -1.0) - (2 * duty - 1)
    def col(q): a = np.where(q < dt, q / dt, 0); b = np.where(q > 1 - dt, (q - 1) / dt, 0); return np.where(q < dt, a + a - a * a - 1, np.where(q > 1 - dt, b * b + b + b + 1, 0))
    return y + col(p) - col((p + 1 - duty) % 1)
def tri(f, n): p = np.cumsum(np.broadcast_to(np.asarray(f, float) / SR, n)) % 1; return np.round((4 * np.abs(p - .5) - 1) * 8) / 8
def zg(n, pas=1): q = R.choice([-1.0, 1.0], n // pas + 2); return np.repeat(q, pas)[:n]
def env(n, d, a=.002): t = np.arange(n) / SR; return np.minimum(1, t / a) * np.exp(-t / d) * np.minimum(1, (n - np.arange(n)) / 200)
B = {k: np.zeros((N + SR * 3, 2)) for k in ("mz", "tb", "fx")}
def pune(b, x, t, v=1.0, p=0.0):
    i = int(t * SR)
    if 0 <= i < N: B[b][i:i + len(x)] += np.stack([x * min(1, 1 - p), x * min(1, 1 + p)], 1)[:len(B[b]) - i] * v
def note(m, d, duty=.25, dec=.18, vib=0): n = int(d * SR); t = np.arange(n) / SR; return puls(hz(m) * (1 + vib * np.sin(2 * np.pi * 6 * t) * np.minimum(1, t / .15)), n, duty) * env(n, dec)
def bas(m, d): n = int(d * SR); return tri(hz(m), n) * np.minimum(1, (n - np.arange(n)) / 300)
def kick(): n = int(.12 * SR); return tri(40 + 150 * np.exp(-np.arange(n) / SR / .018), n) * env(n, .05)
def snare(): n = int(.1 * SR); return filt(zg(n, 3), 900, "high") * env(n, .035)
def hat(d=.012): n = int(.05 * SR); return filt(zg(n, 1), 6000, "high") * env(n, d)
# ---- muzica: 4 măsuri, fiecare cu acordul ei; după ce apare Fulger, alt set, mai luminos
if I["gen"] == "lupta":
    A = dict(ac=[[57, 60, 64], [57, 60, 64], [53, 57, 60], [55, 59, 62]], mel=[76, None, None, 74, 76, None, 72, None, 69, None, None, 71, 72, None, 74, None, 77, None, None, 76, 74, None, 72, None, 71, None, 74, None, 79, None, 78, None], duty=.25)
    Z = dict(ac=[[60, 64, 67], [55, 59, 62], [57, 60, 64], [53, 57, 60]], mel=[79, None, 76, 79, 84, None, None, 83, 81, None, 79, None, 74, None, 79, None, 76, None, 72, 76, 81, None, None, 79, 77, None, 76, None, 77, 79, 81, None], duty=.5)
else:
    A = dict(ac=[[60, 64, 67], [57, 60, 64], [53, 57, 60], [55, 59, 62]], mel=[76, None, 79, None, 84, None, 79, 76, 81, None, 79, None, 76, None, None, None, 77, None, 81, None, 84, None, 81, 77, 79, None, 77, None, 74, None, None, None], duty=.25)
    Z = dict(ac=[[62, 66, 69], [57, 61, 64], [59, 62, 66], [55, 59, 62]], mel=[86, None, 81, 86, 90, None, 86, 90, 88, None, 85, 81, 85, None, 88, None, 90, None, 86, 90, 93, None, 90, 86, 91, None, 88, None, 86, 88, 90, None], duty=.5)
mut = lambda t: any(a <= t < b for a, b in MUT)
def cant(P, t0, t1):
    k = 0
    while t0 + k * S16 < t1:
        t = t0 + k * S16; m = (k // 16) % 4; a = P["ac"][m]; q = k % 16; k += 1
        if mut(t): continue
        if q % 2 == 0:
            r = a[0] - 24 + (12 if q % 4 == 2 else 0); pune("mz", bas(r + (12 if r < 33 else 0), S16 * 1.7), t, .30); x = P["mel"][((k - 1) // 2) % 32]
            if x: pune("mz", note(x, S16 * 3.4, P["duty"], .2, .004), t, .15, .12); pune("mz", note(x, S16 * 3, .125, .2), t + S16 * 1.5, .05, -.5)
        pune("mz", note(a[[0, 1, 2, 1][q % 4]] + 12, S16 * .9, .125, .07), t, .065, -.25)
        if q in (0, 6, 8) or (q == 14 and m == 3): pune("tb", kick(), t, .55)
        if q in (4, 12): pune("tb", snare(), t, .30)
        if q % 2 == 0: pune("tb", hat(.03 if q == 14 else .012), t, .12, .3)
cant(A, 0.0, TR - .02); cant(Z, TR + .22, FIN - .05)
# ---- efecte
def ales(ms, p, duty=.5, d=.1, dec=.09): y = np.zeros(int((p * len(ms) + d) * SR)); [y.__iadd__(np.pad(note(m, d, duty, dec), (int(i * p * SR), 0))[:len(y)] if int(i * p * SR) + int(d * SR) >= len(y) else np.pad(note(m, d, duty, dec), (int(i * p * SR), len(y) - int(i * p * SR) - int(d * SR)))) for i, m in enumerate(ms)]; return y
def gliss(a, b, d, duty=.5, dec=1): n = int(d * SR); return puls(np.geomspace(a, b, n), n, duty) * env(n, dec)
def pocn(d, pas, dec): n = int(d * SR); return zg(n, pas) * env(n, dec)
def trasnet():
    n = int(.9 * SR); t = np.arange(n) / SR; y = filt(zg(n, 2), 5000) * np.exp(-t / .05) + filt(zg(n, 9), 900) * np.exp(-t / .28) * .9; return y + np.pad(gliss(1800, 90, .16, .25), (0, n - int(.16 * SR))) * .5
SFX = {"aparitie": (lambda: np.concatenate([gliss(200, 900, .06, .25), gliss(900, 200, .06, .25)] * 4), .20), "lit": (lambda: note(83 + R.integers(0, 3), .03, .5, .012), .10), "atac": (lambda: gliss(900, 160, .32, .25), .22), "lovit": (lambda: pocn(.22, 7, .07) + np.pad(gliss(320, 70, .16), (0, int(.22 * SR) - int(.16 * SR))) * .6, .36),
       "cursor": (lambda: note(88, .05, .5, .025), .20), "alege": (lambda: ales([88, 95], .05), .22), "creste": (lambda: np.concatenate([gliss(180 * 2 ** (i / 4), 260 * 2 ** (i / 4), .075) for i in range(7)]), .22), "trasnet": (trasnet, .62), "poza": (lambda: np.concatenate([pocn(.05, 2, .012), np.zeros(int(.03 * SR)), pocn(.09, 3, .02)]), .5), "scade": (lambda: np.concatenate([gliss(900 / 2 ** (i / 3), 620 / 2 ** (i / 3), .075) for i in range(7)]), .20),
       "victorie": (lambda: ales([72, 76, 79, 84, 79, 84, 88], .085, .5, .3, .16), .24), "pas": (lambda: kick() + np.pad(snare() * .3, (0, int(.12 * SR) - int(.1 * SR))), .7), "final": (lambda: ales([72, 79, 84, 88, 91], .075, .25, .9, .4), .22), "start": (lambda: ales([76, 76, 88], .11, .5, .16, .1), .20), "salt": (lambda: gliss(230, 760, .17, .25, .2), .24), "mail": (lambda: ales([79, 77], .05, .25, .06), .13), "cade": (lambda: gliss(900, 90, .55, .5, .8), .26),
       "bloc": (lambda: pocn(.08, 6, .02) + np.pad(note(60, .08, .5, .04), (0, 0)), .30), "jos": (lambda: ales([64, 60, 57, 52], .13, .5, .3, .16), .22), "putere": (lambda: ales([62, 66, 69, 74, 78, 81, 86, 90], .045, .25, .16, .1), .24), "zap": (lambda: gliss(2200, 300, .11, .125) + pocn(.11, 2, .03) * .5, .24), "moneda": (lambda: np.concatenate([note(83, .07, .5, .2), note(88, .34, .5, .14)]), .22), "steag": (lambda: gliss(300, 1300, .4, .25, .6), .20)}
for e in I["ev"]: f, v = SFX[e["n"]]; pune("fx", f(), e["t"], v * e["v"])
# acordul de la final, ținut până se termină clipul
r = 60 if I["gen"] == "lupta" else 62
for m, p in ((r - 24, 0), (r, -.3), (r + 4, .3), (r + 7, 0)): n = int(1.9 * SR); pune("mz", (tri(hz(m), n) if m < 50 else puls(hz(m), n, .25)) * env(n, .7), FIN + .8, .22 if m < 50 else .07, p)
for q in range(0, 16, 2): pune("tb", hat(), FIN + 1.0 + q * S16 * 2, .07, .3) if FIN + 1 + q * S16 * 2 < D - .6 else None
y = B["mz"] * .95 + B["tb"] * .75 + B["fx"] * 1.0; e = np.zeros_like(y); d = int(.11 * SR); e[d:] = filt(y, 3500)[:-d][:, ::-1] * .10; y = filt(filt(y + e, 45, "high"), 13000)[:N]
y = np.tanh(y * 1.25 / np.percentile(np.abs(y), 99.7)); f = int(.35 * SR); y[-f:] *= np.linspace(1, 0, f)[:, None]; y /= np.abs(y).max() / .85
w = wave.open(sys.argv[2], "wb"); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((y * 32767).astype(np.int16).tobytes()); w.close()
