// Piesele din plastilină: materiale, fețe, telefonul, fulgerul, decorul. Totul din forme simple, fără modele luate de undeva.
import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
export { T, RoundedBoxGeometry };
let sd = 11; export const rnd = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
export const lerp = (a, b, k) => a + (b - a) * k, cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const eo = (x) => 1 - Math.pow(1 - cl(x), 3), eio = (x) => { x = cl(x); return x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
/** Săritură cu elastic: 0 → 1, cu puțină depășire. */
export const pop = (x) => { x = cl(x); return x === 0 ? 0 : 1 + 2.2 * Math.pow(x - 1, 3) + 1.2 * Math.pow(x - 1, 2); };
export const intre = (t, a, b) => cl((t - a) / (b - a));

// Amprente de degete, ca pe plastilina adevărată.
const cv = document.createElement("canvas"); cv.width = cv.height = 512; { const x = cv.getContext("2d"); x.fillStyle = "#808080"; x.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 26; i++) { const cx = rnd() * 512, cy = rnd() * 512, r = 26 + rnd() * 46, a = rnd() * 6.3; x.save(); x.translate(cx, cy); x.rotate(a); x.scale(1, .66); for (let k = 3; k < r; k += 4.2) { x.beginPath(); x.ellipse(0, k * .12, k, k * 1.1, 0, 0, 6.3); x.strokeStyle = `rgba(${k % 8 < 4 ? 50 : 200},${k % 8 < 4 ? 50 : 200},${k % 8 < 4 ? 50 : 200},${(.2 * (1 - k / r)).toFixed(3)})`; x.lineWidth = 1.7; x.stroke(); } x.restore(); }
  for (let i = 0; i < 60; i++) { const g = x.createRadialGradient(0, 0, 0, 0, 0, 40 + rnd() * 60); const v = rnd() < .5 ? 20 : 235; g.addColorStop(0, `rgba(${v},${v},${v},.17)`); g.addColorStop(1, `rgba(${v},${v},${v},0)`); x.save(); x.translate(rnd() * 512, rnd() * 512); x.fillStyle = g; x.fillRect(-110, -110, 220, 220); x.restore(); } }
export const AMP = new T.CanvasTexture(cv); AMP.wrapS = AMP.wrapT = T.RepeatWrapping;
export const clay = (c, o = {}) => new T.MeshPhysicalMaterial({ color: c, roughness: o.r ?? .72, clearcoat: o.cc ?? .16, clearcoatRoughness: .45, bumpMap: AMP, bumpScale: (o.b ?? 1.6) * 4, metalness: 0, ...(o.em ? { emissive: o.em, emissiveIntensity: o.ei ?? 1 } : {}), ...(o.tr ? { transparent: true, opacity: o.tr } : {}) });
export const luc = (c, o = {}) => new T.MeshPhysicalMaterial({ color: c, roughness: .18, clearcoat: 1, ...o });

const zg = (x, y, z) => Math.sin(x * 3.1 + 1.3) * Math.cos(y * 2.7 + .4) + Math.sin(z * 3.7 + y * 1.9) * .7 + Math.cos(x * 5.3 - z * 4.1) * .35;
/** Suprafața ușor strâmbă, făcută cu mâna. */
export function strâmb(g, a = .014) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), l = Math.hypot(x, y, z) || 1, n = zg(x, y, z) * a; p.setXYZ(i, x + x / l * n, y + y / l * n, z + z / l * n); } return g; }
export const M = (g, m, x = 0, y = 0, z = 0, p) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; if (p) p.add(o); return o; };
export const G = (p, x = 0, y = 0, z = 0) => { const g = new T.Group(); g.position.set(x, y, z); if (p) p.add(g); return g; };
export const cutie = (w, h, d, r, m, x, y, z, p, a) => M(strâmb(new RoundedBoxGeometry(w, h, d, 8, r), a), m, x, y, z, p);
export const bila = (r, m, x, y, z, p, s) => { const o = M(strâmb(new T.SphereGeometry(r, 40, 28), r * .03), m, x, y, z, p); if (s) o.scale.set(...s); return o; };
export const cil = (a, b, h, m, x, y, z, p, n = 48) => M(strâmb(new T.CylinderGeometry(a, b, h, n, 6), .01), m, x, y, z, p);
export const caps = (r, l, m, x, y, z, p) => M(strâmb(new T.CapsuleGeometry(r, l, 8, 20), r * .05), m, x, y, z, p);
export const inel = (R, r, m, x, y, z, p, arc) => M(strâmb(new T.TorusGeometry(R, r, 20, 60, arc ?? Math.PI * 2), r * .08), m, x, y, z, p);
export const tub = (pts, r, m, p) => M(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map((q) => new T.Vector3(...q))), 48, r, 14), m, 0, 0, 0, p);
export const strung = (pts, m, x, y, z, p) => M(strâmb(new T.LatheGeometry(pts.map((q) => new T.Vector2(...q)), 56), .012), m, x, y, z, p);
export const forma = (f, d, b, m, x, y, z, p, seg = 6) => { const s = new T.Shape(); f(s); const g = new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: seg, curveSegments: 28 }); g.translate(0, 0, -d / 2); return M(g, m, x, y, z, p); };

export const NEGRU = "#1A1A19", ALB = "#F6F4EC", LIME = "#C6FF4A";
/** Fața: ochi care clipesc și se uită, sprâncene, gură care vorbește. */
export function fata(p, o = {}) {
  const { x = 0, y = 0, z = 1, s = 1, gap = .3, gy = -.34, spr = NEGRU, ochi = .19, br = 1.72 } = o; const g = G(p, x, y, z); g.scale.setScalar(s); if (o.ry) g.rotation.y = o.ry; if (o.rx) g.rotation.x = o.rx;
  const E = [-1, 1].map((k) => { const e = G(g, k * gap, 0, 0); const w = bila(ochi, clay("#FFFFFF", { b: .3, r: .35, cc: .8 }), 0, 0, 0, e, [1, 1.12, .55]); const pu = G(e); M(new T.SphereGeometry(ochi * .52, 24, 18), luc("#111110"), 0, 0, 0, pu).scale.set(1, 1.1, .5); M(new T.SphereGeometry(ochi * .15, 12, 10), new T.MeshBasicMaterial({ color: "#fff" }), ochi * .17, ochi * .2, ochi * .25, pu); const b = caps(.036, .2, clay(spr, { b: .4 }), 0, ochi * br, .05, e); b.rotation.z = Math.PI / 2; b.castShadow = false; return { e, w, pu, b, k }; });
  const gu = G(g, 0, gy, .02); const inch = M(new T.SphereGeometry(.15, 28, 20), clay("#3A1210", { b: .2, r: .5 }), 0, 0, 0, gu); const li = bila(.085, clay("#F0705F", { b: .3 }), 0, -.05, .035, gu); const zam = M(new T.TorusGeometry(.13, .026, 12, 30, Math.PI * .8), clay(spr, { b: .2 }), 0, 0, .02, gu); const dr = caps(.024, .2, clay(spr, { b: .2 }), 0, 0, .03, gu); dr.rotation.z = Math.PI / 2;
  if (o.obraji) for (const k of [-1, 1]) { const q = bila(.09, clay(o.obraji, { b: .3 }), k * (gap + .2), gy * .55, -.03, g, [1.15, .7, .35]); q.castShadow = false; }
  g.set = ({ look = [0, 0], clip = 0, des = 0, st = "zambet", lat = 1, pl = 1 } = {}) => {
    for (const { e, w, pu, b, k } of E) { const h = lerp(pl, .08, clip); e.scale.y = h; pu.position.set(look[0] * ochi * .42, look[1] * ochi * .42, ochi * .5); b.scale.set(1, 1, 1);
      const B = { zambet: [.0, 0], trist: [-.45, .02], nervos: [.5, -.05], mirat: [-.12, .11], plat: [0, -.03], viclean: [k > 0 ? .1 : .35, k > 0 ? .1 : -.05] }[st] || [0, 0]; b.rotation.z = Math.PI / 2 + -k * B[0] * -1; b.position.y = (ochi * br + B[1]) / Math.max(.35, h) * (h > .3 ? 1 : .35) ; }
    if (des < .04 && st === "mirat") { des = .34; lat = .62; } const v = des > .04; inch.visible = li.visible = v; dr.visible = !v && st === "plat"; zam.visible = !v && !dr.visible; inch.scale.set(lat * lerp(.75, 1.05, des), lerp(.18, 1.05, des), .32); li.scale.set(1.1, .55 * des, .5); li.position.y = -.1 * des;
    const tr = st === "trist" || st === "nervos"; zam.rotation.z = tr ? Math.PI * .1 : Math.PI * 1.1; zam.position.y = tr ? -.1 : .07; };
  g.set(); return g; }

const BP = [[15.6, 1], [4.4, 13.6], [11.3, 13.6], [8.6, 23], [19.7, 10.3], [12.8, 10.3]];
/** Fulgerul din siglă, din plastilină. Fără ochi: Fulger nu are față. */
export function fulger(p, s = 1, m) { const g = G(p); const o = forma((q) => { BP.forEach(([x, y], i) => (i ? q.lineTo : q.moveTo).call(q, (x - 12) / 11, (12 - y) / 11)); q.closePath(); }, .2, .07, m || clay(LIME, { em: LIME, ei: .22 }), 0, 0, 0, g, 8); g.scale.setScalar(s); g.o = o; return g; }
/** Telefonul lui: ecran negru cu fulgerul aprins. */
export function telefon(p) { const g = G(p); cutie(.78, 1.5, .13, .06, clay("#2A2A29", { r: .4, cc: .7, b: .4 }), 0, 0, 0, g); const e = M(new RoundedBoxGeometry(.7, 1.42, .02, 5, .01), new T.MeshPhysicalMaterial({ color: "#0B0B0A", roughness: .62 }), 0, 0, .066, g); e.castShadow = false; const b = fulger(g, .27, new T.MeshStandardMaterial({ color: LIME, emissive: LIME, emissiveIntensity: 1.1 })); b.position.z = .1; b.scale.z = .08; g.b = b; const L = new T.PointLight(LIME, 0, 4, 1.6); L.position.set(0, 0, .8); g.add(L); g.L = L; return g; }

/** Decorul: podea care urcă în perete, fără muchie. */
export function decor(sc, c, c2) { const N = 40, pr = [[0, 9]]; for (let i = 0; i <= N; i++) { const a = i / N * Math.PI / 2; pr.push([2.6 - 2.6 * Math.cos(a), -2.2 - 2.6 * Math.sin(a)]); } pr.push([16, -4.8]); const v = [], ix = [], uv = []; pr.forEach(([y, z], i) => { for (const x of [-16, 16]) { v.push(x, y, z); uv.push(x / 6, i / 6); } if (i) { const a = i * 2; ix.push(a - 2, a - 1, a, a - 1, a + 1, a); } });
  const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(v, 3)); g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); const m = new T.Mesh(g, new T.MeshStandardMaterial({ color: c, roughness: .95, bumpMap: AMP, bumpScale: .5, side: T.DoubleSide })); m.receiveShadow = true; sc.add(m); sc.background = new T.Color(c2 || c); return m; }
/** Umbra moale de sub obiect. */
export function pata(p, w, d, a = .4, x = 0, z = 0) { const n = 96, b = new Uint8Array(n * n * 4); for (let i = 0; i < n * n; i++) { const r = Math.hypot((i % n) / (n - 1) * 2 - 1, Math.floor(i / n) / (n - 1) * 2 - 1), k = Math.max(0, 1 - r * 1.06); b.set([20, 14, 8, 255 * a * k * k * (1.6 - .6 * k)], i * 4); } const t = new T.DataTexture(b, n, n); t.magFilter = t.minFilter = T.LinearFilter; t.needsUpdate = true; const m = new T.Mesh(new T.PlaneGeometry(w * 1.1, d * 1.1), new T.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false })); m.rotation.x = -Math.PI / 2; m.position.set(x, .012, z); p.add(m); return m; }
