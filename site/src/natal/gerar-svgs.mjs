/**
 * Gera os enfeites de Natal em SVG (public/natal/) e as medidas de cada um
 * (src/natal/enfeites.json).
 *
 * Os desenhos são procedurais (galhos de pinheiro, bolas, laços, pinhas,
 * luzes), portados do protótipo "Natal Morabilidade". Cada enfeite tem uma
 * semente fixa: rodar de novo gera exatamente os mesmos arquivos.
 *
 * Cada ramo sai em dois arquivos: o desenho parado (`nome.svg`) e só o que
 * pisca (`nome-brilho.svg`, luzinhas e estrelas). Animação dentro de um <img>
 * faz o navegador redesenhar a imagem inteira a cada quadro; separando, ele
 * só redesenha as luzinhas, e o pinheiro (milhares de agulhas) fica parado.
 *
 * Uso, na pasta site/:  node src/natal/gerar-svgs.mjs
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const AQUI = dirname(fileURLToPath(import.meta.url));
const PASTA_SVG = join(AQUI, "../../public/natal");
const ARQUIVO_MEDIDAS = join(AQUI, "enfeites.json");

// ── Texto SVG no lugar do React.createElement do protótipo ──────────────────
const KEBAB = new Set(["stopColor", "stopOpacity", "strokeWidth", "strokeLinecap", "floodColor", "floodOpacity"]);
const kebab = (k) => k.replace(/[A-Z]/g, (m) => "-" + m.toLowerCase());
const num = (v) => (typeof v === "number" ? String(+v.toFixed(2)) : v);

function h(tag, attrs, ...filhos) {
  let a = "";
  for (const [k, v] of Object.entries(attrs || {})) {
    if (k === "key" || v == null || v === false) continue;
    if (k === "style") {
      const s = Object.entries(v).map(([sk, sv]) => `${kebab(sk)}:${sv}`).join(";");
      if (s) a += ` style="${s}"`;
    } else {
      a += ` ${KEBAB.has(k) ? kebab(k) : k}="${num(v)}"`;
    }
  }
  const corpo = filhos.flat(Infinity).filter((f) => f != null && f !== false && f !== "").join("");
  return corpo ? `<${tag}${a}>${corpo}</${tag}>` : `<${tag}${a}/>`;
}

// ── Caixa ocupada pelo desenho (o <img> recorta o que sai do viewBox) ───────
let caixa = null;
function novaCaixa() {
  caixa = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
}
function marca(x, y, r = 0) {
  if (!caixa) return;
  caixa.x0 = Math.min(caixa.x0, x - r);
  caixa.y0 = Math.min(caixa.y0, y - r);
  caixa.x1 = Math.max(caixa.x1, x + r);
  caixa.y1 = Math.max(caixa.y1, y + r);
}

// ── Geradores (mesma ordem de sorteio do protótipo) ─────────────────────────
const rng = (seed) => {
  let s = (seed * 2654435761) >>> 0 || 7;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
};
const PINE_B = ["#142c1d", "#183424", "#1d3b29"];
const PINE_F = ["#234631", "#2a5139", "#305a3f"];
const PINE_H = ["#45744f", "#548259", "#628f63"];
const f1 = (n) => String(+n.toFixed(1));
/** Par de coordenadas sem espaço antes de número negativo. */
const par = (x, y) => {
  const b = f1(y);
  return f1(x) + (b.startsWith("-") ? "" : " ") + b;
};
const SPARK = "M0 -10Q0 0 10 0Q0 0 0 10Q0 0-10 0Q0 0 0-10Z";
const P = ""; // prefixo de id: cada arquivo tem os seus <defs>

function defs() {
  const rg = (id, stops) =>
    h("radialGradient", { id: P + id, cx: "34%", cy: "30%", r: "78%" }, stops.map((c) => h("stop", { offset: c[0], stopColor: c[1] })));
  return h(
    "defs",
    null,
    rg("gold", [[0, "#fff7dc"], [0.28, "#efd894"], [0.68, "#b98f3c"], [1, "#5f4518"]]),
    rg("bordo", [[0, "#c56670"], [0.35, "#8b2735"], [1, "#430d17"]]),
    rg("champ", [[0, "#fbf4e2"], [0.5, "#dcc796"], [1, "#9a8152"]]),
    h("linearGradient", { id: P + "rib", x1: 0, y1: 0, x2: 0, y2: 1 }, h("stop", { offset: 0, stopColor: "#a63543" }), h("stop", { offset: 1, stopColor: "#5a1320" })),
    h("linearGradient", { id: P + "met", x1: 0, y1: 0, x2: 1, y2: 1 }, h("stop", { offset: 0, stopColor: "#fff3c9" }), h("stop", { offset: 0.5, stopColor: "#d8b866" }), h("stop", { offset: 1, stopColor: "#86662a" })),
    h("radialGradient", { id: P + "led" }, h("stop", { offset: 0, stopColor: "#ffe2a6", stopOpacity: 0.9 }), h("stop", { offset: 0.35, stopColor: "#ffc970", stopOpacity: 0.45 }), h("stop", { offset: 1, stopColor: "#ffc970", stopOpacity: 0 })),
    h("radialGradient", { id: P + "glw" }, h("stop", { offset: 0, stopColor: "#ffd590", stopOpacity: 0.34 }), h("stop", { offset: 0.55, stopColor: "#ffcf86", stopOpacity: 0.12 }), h("stop", { offset: 1, stopColor: "#ffcf86", stopOpacity: 0 })),
    h("filter", { id: P + "sh", x: "-40%", y: "-40%", width: "180%", height: "180%" }, h("feDropShadow", { dx: 0, dy: 2, stdDeviation: 2.2, floodColor: "#000", floodOpacity: 0.3 })),
  );
}

function sprig(r, A, ang, L, map, k, opt = {}) {
  const tone = opt.tone || "front";
  const depth = opt.depth ?? 1;
  const rad = (ang * Math.PI) / 180;
  const bend = (r() - 0.5) * 0.55;
  const B = { x: A.x + Math.cos(rad + bend) * L * 0.5, y: A.y + Math.sin(rad + bend) * L * 0.5 };
  const C = { x: A.x + Math.cos(rad) * L, y: A.y + Math.sin(rad) * L };
  const Pt = (t) => ({ x: (1 - t) ** 2 * A.x + 2 * (1 - t) * t * B.x + t * t * C.x, y: (1 - t) ** 2 * A.y + 2 * (1 - t) * t * B.y + t * t * C.y });
  const T = (t) => {
    const dx = 2 * (1 - t) * (B.x - A.x) + 2 * t * (C.x - B.x);
    const dy = 2 * (1 - t) * (B.y - A.y) + 2 * t * (C.y - B.y);
    const l = Math.hypot(dx, dy) || 1;
    return { x: dx / l, y: dy / l };
  };
  const seg = (a, b) => {
    const m = map(a), n = map(b);
    marca(m.x, m.y);
    marca(n.x, n.y);
    // Agulhas em coordenadas inteiras: no tamanho em que aparecem (até ~1 px
    // por unidade) não muda nada no desenho e o arquivo cai quase pela metade.
    const mx = Math.round(m.x), my = Math.round(m.y);
    return `M${par(mx, my)}l${par(Math.round(n.x) - mx, Math.round(n.y) - my)}`;
  };
  const rot = (d, a) => ({ x: d.x * Math.cos(a) - d.y * Math.sin(a), y: d.x * Math.sin(a) + d.y * Math.cos(a) });
  const back_ = tone === "back" ? ["#0d2014", "#10261a", "#132b1d"] : PINE_B;
  const front_ = tone === "back" ? ["#183522", "#1b3a27"] : PINE_F;
  const hi_ = tone === "back" ? ["#2a4f36", "#305a3d"] : PINE_H;
  let back = "", front = "", hi = "", gold = "";
  const n = Math.max(8, Math.round(L / 2.3));
  for (let i = 0; i < n; i++) {
    const t = 0.04 + (0.96 * i) / n, p = Pt(t), d = T(t), taper = 1 - 0.45 * t;
    for (const sd of [-1, 1]) {
      const nl = k * (13 * taper + r() * 2.6), d1 = rot(d, sd * (0.78 + r() * 0.32));
      back += seg(p, { x: p.x + d1.x * nl, y: p.y + d1.y * nl });
      const d2 = rot(d, sd * (0.4 + r() * 0.28)), nl2 = nl * 0.76, e = { x: p.x + d2.x * nl2, y: p.y + d2.y * nl2 };
      if (opt.gold && t > 0.62 && r() < 0.1) gold += seg(p, e);
      else if (t > 0.45 && r() < 0.42) hi += seg(p, e);
      else front += seg(p, e);
    }
  }
  const tp = Pt(1), td = T(1);
  hi += seg(tp, { x: tp.x + td.x * 7 * k, y: tp.y + td.y * 7 * k });
  const a = map(A), b = map(B), c = map(C);
  marca(a.x, a.y);
  marca(b.x, b.y);
  marca(c.x, c.y);
  const pick = (arr) => arr[Math.floor(r() * arr.length)];
  const bk = opt.bk;
  const add = (d, col, wd, op) => {
    if (!d) return;
    const kk = col + "|" + wd.toFixed(1) + "|" + (op || 1);
    bk[kk] = (bk[kk] || "") + d;
  };
  add(`M${par(a.x, a.y)}Q${par(b.x, b.y)} ${par(c.x, c.y)}`, "#3b2a1a", 1.5 * k);
  add(back, pick(back_), 1.7 * k);
  add(front, pick(front_), 1.4 * k);
  add(hi, pick(hi_), 1.15 * k);
  add(gold, "#d7bd72", 1.05 * k, 0.8);
  if (depth > 0) {
    let side = r() < 0.5 ? -1 : 1;
    [0.3, 0.52, 0.72].forEach((t0, i) => {
      if (i === 2 && r() < 0.5) return;
      const p0 = Pt(t0), d0 = T(t0), a0 = (Math.atan2(d0.y, d0.x) * 180) / Math.PI + side * (30 + r() * 16);
      sprig(r, p0, a0, L * (0.4 + r() * 0.14) * (1 - t0 * 0.45), map, k * 0.88, { tone, depth: depth - 1, gold: opt.gold, bk });
      side = -side;
    });
  }
}

function emit(bk) {
  return h(
    "g",
    { strokeLinecap: "round", fill: "none" },
    Object.entries(bk).map(([kk, d]) => {
      const [col, wd, op] = kk.split("|");
      return h("path", { d, stroke: col, strokeWidth: +wd, opacity: +op === 1 ? null : +op });
    }),
  );
}

function cone(x, y, s, ang) {
  const rows = [], n = 7;
  for (let j = 0; j < n; j++) {
    const t = j / (n - 1), yy = -s * 0.46 + t * s * 0.92, w = s * 0.34 * Math.sin(Math.PI * (0.12 + 0.82 * t));
    for (const q of [-1, 0, 1]) {
      rows.push(h("path", { d: `M${par(q * w * 0.55 - w * 0.42, yy)}Q${par(q * w * 0.55, yy + s * 0.17)} ${par(q * w * 0.55 + w * 0.42, yy)}`, fill: j % 2 ? "#7b5534" : "#8f673f", stroke: "#3f2814", strokeWidth: 0.6 }));
    }
  }
  return h(
    "g",
    { transform: `translate(${f1(x)} ${f1(y)}) rotate(${ang || 0})`, filter: `url(#${P}sh)` },
    h("ellipse", { cx: 0, cy: 0, rx: s * 0.3, ry: s * 0.5, fill: "#4f3219" }),
    rows,
    h("path", { d: `M${par(-s * 0.14, -s * 0.3)}Q${par(-s * 0.2, 0)} ${par(-s * 0.1, s * 0.28)}`, stroke: "#e2c993", strokeWidth: 0.9, fill: "none", opacity: 0.35 }),
  );
}

function bauble(x, y, R, type) {
  const matte = type === "champ";
  return h(
    "g",
    { filter: `url(#${P}sh)` },
    h("rect", { x: x - R * 0.24, y: y - R * 1.2, width: R * 0.48, height: R * 0.32, rx: R * 0.07, fill: `url(#${P}met)` }),
    h("circle", { cx: x, cy: y, r: R, fill: `url(#${P}${type})` }),
    type === "bordo" ? h("path", { d: `M${par(x - R * 0.96, y + R * 0.1)}Q${par(x, y + R * 0.5)} ${par(x + R * 0.96, y + R * 0.1)}`, stroke: "#e3c77c", strokeWidth: Math.max(0.6, R * 0.07), fill: "none", opacity: 0.75 }) : null,
    h("ellipse", { cx: x - R * 0.34, cy: y - R * 0.38, rx: R * 0.3, ry: R * 0.17, fill: "#fff", opacity: matte ? 0.25 : 0.55, transform: `rotate(-32 ${f1(x - R * 0.34)} ${f1(y - R * 0.38)})` }),
  );
}

function star5(x, y, R, anim) {
  let d = "";
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? R * 0.42 : R;
    d += (i ? "L" : "M") + par(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  return h("path", { d: d + "Z", fill: `url(#${P}met)`, filter: `url(#${P}sh)`, style: anim ? { animation: anim, transformBox: "fill-box", transformOrigin: "center" } : null });
}

// No protótipo a animação (transform: scale) apagava o translate do brilho e
// ele ia parar no canto (0,0) do desenho. Aqui o translate fica num <g> por fora.
function spark(x, y, R, anim, color) {
  marca(x, y, R);
  return h(
    "g",
    { transform: `translate(${f1(x)} ${f1(y)}) scale(${+(R / 10).toFixed(3)})` },
    h("path", { d: SPARK, fill: color || "#fbe9b8", style: anim ? { animation: anim, transformBox: "fill-box", transformOrigin: "center" } : null }),
  );
}

function led(x, y, anim) {
  marca(x, y, 6.5);
  return h("g", { style: anim ? { animation: anim } : null }, h("circle", { cx: x, cy: y, r: 6.5, fill: `url(#${P}led)` }), h("circle", { cx: x, cy: y, r: 1.7, fill: "#fff4d8" }));
}

function bow(x, y, s) {
  return h(
    "g",
    { transform: `translate(${f1(x)} ${f1(y)}) scale(${+(s / 26).toFixed(3)})`, filter: `url(#${P}sh)` },
    h("path", { d: "M-2 1C-6 9-10 17-14 27L-8 24L-5 30C-3 20-1 10 2 2Z", fill: `url(#${P}rib)` }),
    h("path", { d: "M2 1C6 9 10 17 13 26L7 24L4 29C3 19 1 10-2 2Z", fill: `url(#${P}rib)` }),
    h("path", { d: "M0 0C-8-12-24-16-26-6C-27 2-14 4 0 0Z", fill: `url(#${P}rib)` }),
    h("path", { d: "M0 0C8-12 24-16 26-6C27 2 14 4 0 0Z", fill: `url(#${P}rib)` }),
    h("path", { d: "M-4-1C-10-6-18-9-22-6M4-1C10-6 18-9 22-6", stroke: "#3a0810", strokeWidth: 1, fill: "none", opacity: 0.45 }),
    h("path", { d: "M-21-9C-15-12-8-9-4-4M21-9C15-12 8-9 4-4", stroke: "#d96a76", strokeWidth: 0.9, fill: "none", opacity: 0.5 }),
    h("rect", { x: -4.5, y: -4.5, width: 9, height: 8, rx: 3, fill: "#7d1f2d" }),
  );
}

function bell(x, y, s) {
  return h(
    "g",
    { transform: `translate(${f1(x)} ${f1(y)}) scale(${+(s / 10).toFixed(3)})`, filter: `url(#${P}sh)` },
    h("circle", { cx: 0, cy: -11.5, r: 2.2, fill: "none", stroke: "#c9a656", strokeWidth: 1.2 }),
    h("path", { d: "M-9 8C-9-1-7-10 0-10C7-10 9-1 9 8L11 10L-11 10Z", fill: `url(#${P}met)` }),
    h("path", { d: "M-5 4C-5-3-4-7 0-8", stroke: "#fff6d4", strokeWidth: 1.3, fill: "none", opacity: 0.7, strokeLinecap: "round" }),
    h("circle", { cx: 0, cy: 12, r: 2.4, fill: "#a98336" }),
  );
}

/** Desenha o enfeite. Estrela e brilho piscam, então vão para a camada de brilho. */
function ornament(o, x, y, rv) {
  const tw = `mbStar ${f1(4 + rv * 3)}s ease-in-out ${f1(-rv * 5)}s infinite`;
  const grande = o.t === "bow" || o.t === "bell" || o.t === "cone";
  marca(x, y, o.s * (grande ? 1.6 : 1.4));
  switch (o.t) {
    case "gold":
    case "bordo":
    case "champ":
      return { camada: "base", el: bauble(x, y, o.s, o.t) };
    case "bow":
      return { camada: "base", el: bow(x, y, o.s) };
    case "bell":
      return { camada: "base", el: bell(x, y, o.s) };
    case "cone":
      return { camada: "base", el: cone(x, y, o.s, o.a) };
    case "star":
      return { camada: "brilho", el: star5(x, y, o.s, tw) };
    case "spark":
      return { camada: "brilho", el: spark(x, y, o.s, tw) };
  }
  throw new Error(`enfeite desconhecido: ${o.t}`);
}

function cluster(o) {
  const { w, H, seed, corner = "tl", n = 7, spread = [0, 90], len = [80, 150], k = 1, orn = [], leds = 0, ox = 0, oy = 0 } = o;
  const glow = o.glow ?? len[1] >= 100, gold = o.gold ?? true;
  const r = rng(seed), fx = corner[1] === "r", fy = corner[0] === "b";
  const map = (q) => ({ x: fx ? w - q.x : q.x, y: fy ? H - q.y : q.y });
  const base = [defs()], brilho = [defs()];
  if (glow) {
    const g = map({ x: ox + len[1] * 0.22, y: oy + len[1] * 0.22 });
    // O halo inteiro entra na caixa: cortado pelo <img>, viraria um retângulo.
    marca(g.x, g.y, len[1] * 0.62);
    base.push(h("circle", { cx: g.x, cy: g.y, r: len[1] * 0.62, fill: `url(#${P}glw)` }));
  }
  const bkB = {}, bkF = {};
  for (let i = 0; i < n; i++) {
    const ang = spread[0] + (spread[1] - spread[0]) * (n === 1 ? 0.5 : i / (n - 1)) + (r() - 0.5) * 9;
    sprig(r, { x: ox + (r() - 0.5) * 10, y: oy + (r() - 0.5) * 10 }, ang, (len[0] + r() * (len[1] - len[0])) * 1.04, map, k, { tone: "back", depth: 1, bk: bkB });
  }
  base.push(emit(bkB));
  const m = Math.max(2, Math.round(n * 0.65)), sp0 = spread[0] + 8, sp1 = spread[1] - 8;
  for (let i = 0; i < m; i++) {
    const ang = sp0 + (sp1 - sp0) * (m === 1 ? 0.5 : (i + 0.5) / m) + (r() - 0.5) * 10;
    sprig(r, { x: ox + (r() - 0.5) * 8, y: oy + (r() - 0.5) * 8 }, ang, (len[0] + r() * (len[1] - len[0])) * 0.72, map, k * 0.95, { tone: "front", depth: 1, gold, bk: bkF });
  }
  base.push(emit(bkF));
  for (let i = 0; i < leds; i++) {
    const a = ((spread[0] + r() * (spread[1] - spread[0])) * Math.PI) / 180, dd = len[0] * 0.25 + r() * len[1] * 0.75;
    const q = map({ x: ox + Math.cos(a) * dd, y: oy + Math.sin(a) * dd }), rv = r();
    brilho.push(led(q.x, q.y, `mbTwinkle ${f1(3.4 + rv * 3)}s ease-in-out ${f1(-rv * 6)}s infinite`));
  }
  orn.forEach((it) => {
    const q = map(it);
    const { camada, el } = ornament(it, q.x, q.y, r());
    (camada === "base" ? base : brilho).push(el);
  });
  return { base, brilho: brilho.length > 1 ? brilho : null };
}

function garland(seed) {
  const W = 1600, r = rng(seed), id = (q) => q;
  const base = [defs()], brilho = [defs()];
  const baseY = (x) => 40 + Math.sin(x / 210) * 5;
  const step = 30, gb = {};
  for (let x = -30; x < W + 30; x += step) {
    const y = baseY(x);
    sprig(r, { x, y: y - 4 }, -18 + r() * 14, 46 + r() * 22, id, 0.85, { depth: 0, gold: true, bk: gb });
    sprig(r, { x: x + step * 0.5, y }, 18 + r() * 26, 54 + r() * 30, id, 0.9, { depth: 0, gold: true, bk: gb });
    sprig(r, { x: x + step * 0.3, y: y + 2 }, 150 + r() * 26, 50 + r() * 30, id, 0.9, { depth: 0, gold: true, bk: gb });
  }
  base.push(emit(gb));
  let wire = "";
  const swags = 10, sag = 18;
  for (let s = 0; s < swags; s++) {
    const x0 = (s * W) / swags, x1 = ((s + 1) * W) / swags;
    wire += `M${par(x0, baseY(x0) + 14)}Q${par((x0 + x1) / 2, baseY(x0) + 14 + sag * 2)} ${par(x1, baseY(x1) + 14)}`;
  }
  base.push(h("path", { d: wire, stroke: "#c9b77a", strokeWidth: 0.8, fill: "none", opacity: 0.7 }));
  const nb = 110;
  for (let i = 0; i < nb; i++) {
    const u = (i + 0.5) / nb, sw = u * swags, f = sw - Math.floor(sw), x = u * W, y = baseY(x) + 14 + sag * 4 * f * (1 - f), rv = r();
    brilho.push(led(x, y, `mbTwinkle ${f1(3 + rv * 3)}s ease-in-out ${f1(-rv * 6)}s infinite`));
  }
  const cyc = [{ t: "gold", s: 11 }, { t: "bow", s: 22 }, { t: "bordo", s: 10 }, { t: "star", s: 9 }, { t: "champ", s: 12 }, { t: "bell", s: 11 }, { t: "bordo", s: 9 }, { t: "gold", s: 8 }];
  for (let x = 70, i = 0; x < W; x += 150, i++) {
    const o = cyc[i % cyc.length], y = baseY(x) + (o.t === "bow" ? 18 : 22), hang = o.t === "bow" || o.t === "star" ? 0 : 12 + r() * 20;
    if (hang) base.push(h("line", { x1: x, y1: f1(y - 4), x2: x, y2: f1(y + hang - o.s), stroke: "#c9ab5c", strokeWidth: 0.8 }));
    const { camada, el } = ornament(o, x, y + hang, r());
    (camada === "base" ? base : brilho).push(el);
  }
  return { base, brilho };
}

function reindeer(opts = {}) {
  const c1 = opts.light || "#fff3d4", c2 = opts.dark || "#d9b76a", trail = opts.trail !== false, gid = "rd";
  const shapes = opts.gallop ? [
    "M43 52C49 44 56 40 68 40C85 40 105 41 125 41C140 41 151 46 156 54C160 62 153 69 142 71C132 72 125 68 119 65C106 63 94 64 82 66C75 67 70 71 63 72C52 74 43 68 42 61Z",
    "M55 58C48 53 45 45 40 38C37 34 34 31 29 32C24 33 19 37 14 39C11 40 12 44 16 45L26 45C31 45 33 49 35 55C37 62 42 67 49 67Z",
    "M34 34Q39 27 45 27Q43 33 38 37Z",
    "M56 64C53 70 48 75 43 79L37 86L32 87L33 83L39 76C43 72 47 68 49 63Z",
    "M66 67C64 75 60 80 56 85L53 94L48 99L47 96L50 83C54 77 57 72 59 67Z",
    "M144 66C148 72 154 75 161 76L175 79L180 82L176 84L159 82C149 81 140 77 135 70Z",
    "M134 69C138 77 144 82 150 87L156 96L163 102L160 104L152 100L145 91C136 86 129 78 126 72Z",
    "M153 50Q163 42 172.5 45Q167 50 156 55Z",
  ] : [
    "M44 54C50 44 66 38.5 90 39C112 39.6 132 41 147 45C157 48 163 54 161 60.5C159 66.5 151 69.5 141 68.6C126 67.4 108 64.6 90 67.4C72 70.4 54 69.6 46 62Z",
    "M47 57C43 49 41 43 37 37C35 33 31 31 27 31.5L17 36C12.5 38 12.5 42 16.5 43.2L26.5 44.5C30.5 46.5 34 51 38 59Z",
    "M34 33L41 27.5L39.5 35Z",
    "M56 66C52 74 46 80 40 84C36 86.4 32 86.2 30 84.4C34 82.6 38 80.4 41 77C45 72 48 68 50 64Z",
    "M66 70C64 80 59 90 53 96.5L48.5 98.5C50.5 92.5 54.5 86 57 78C58 74 59 70 60 68Z",
    "M139 66C151 72 163 76 177 78L183 80.5C177 82.4 166 82.2 156 80.4C146 78.4 138 74.5 132 70Z",
    "M131 70C139 80 149 90 161 100L165 104.5C157 102.4 147 96.5 139 88.5C133 82.5 129 76.5 126.5 72Z",
    "M158 50C164 45.5 168 44 172.5 45C168.5 48.5 164.5 52 160.5 54.5Z",
  ];
  const antlers = "M33.5 31.5C34.5 22 38.5 14 46.5 8.5C50.5 5.6 54.5 4.4 59 4.4M38 20C35 16 31 13.2 26.5 12.4M42 13.5C43 9.5 43 6 42 2.4M49 7.4C51 4.6 53 2.6 55.6 1M30.5 31.5C28.5 23 24.5 17 18.5 12.6M25.5 18.6C22.5 15 18.6 13 14.2 12.8M21.4 15C20.6 11.4 19 8.6 16.4 6.4";
  const r = rng(77);
  const kids = [h("defs", null, h("linearGradient", { id: gid, x1: 0, y1: 0, x2: 1, y2: 1 }, h("stop", { offset: 0, stopColor: c1 }), h("stop", { offset: 1, stopColor: c2 })))];
  const fill = `url(#${gid})`;
  const gallop = !!opts.gallop;
  if (!gallop) {
    for (const i of [0, 1, 2, 7]) kids.push(h("path", { d: shapes[i], fill }));
    kids.push(h("g", null, [3, 4, 5, 6].map((i) => h("path", { d: shapes[i], fill }))));
  }
  const deer = [];
  const legs = [
    [3, 53, 65, "rd-front", "-.11s"],
    [5, 137, 67, "rd-back", "-.11s"],
    [4, 62, 69, "rd-front", "0s"],
    [6, 131, 71, "rd-back", "0s"],
  ];
  if (gallop) for (const [shape, x, y, stride, delay] of legs) {
    deer.push(h("path", {
      d: shapes[shape], fill,
      style: { transformOrigin: `${x}px ${y}px`, animation: `${stride} .72s ease-in-out ${delay} infinite` },
    }));
  }
  for (const i of [0, 7]) deer.push(h("path", { d: shapes[i], fill }));
  const head = (gallop ? [1, 2] : []).map((i) => h("path", { d: shapes[i], fill }));
  head.push(h("path", { d: antlers, fill: "none", stroke: fill, strokeWidth: 2.1, strokeLinecap: "round" }));
  (gallop ? deer : head).push(h("path", { d: gallop ? "M57 46C75 41 110 43 133 45" : "M58 45C76 42 104 42 128 44", fill: "none", stroke: "#fffaf0", strokeWidth: 0.8, opacity: 0.55, strokeLinecap: "round" }));
  [[59, 4.4, 4], [16.4, 6.4, 3.2], [42, 2.4, 2.8]].forEach((nn) => {
    const rv = r();
    head.push(spark(nn[0], nn[1], nn[2], `mbStar ${f1(3 + rv * 3)}s ease-in-out ${f1(-rv * 4)}s infinite`, "#fff8e4"));
  });
  if (!gallop) kids.push(...head);
  if (trail) {
    kids.push(h("defs", null, h("linearGradient", { id: "rd-trail", gradientUnits: "userSpaceOnUse", x1: 168, y1: 0, x2: 335, y2: 0 },
      h("stop", { offset: 0, stopColor: "#fff4cf", stopOpacity: 0.72 }),
      h("stop", { offset: 0.52, stopColor: "#f6d695", stopOpacity: 0.36 }),
      h("stop", { offset: 1, stopColor: "#f6d695", stopOpacity: 0 }),
    )));
    const wake = [h("g", { class: "rd-ribbon", fill: "none", stroke: "url(#rd-trail)", strokeLinecap: "round" },
      h("path", { d: "M169 47C196 50 213 68 242 66S294 37 334 60", strokeWidth: 4, opacity: 0.22 }),
      h("path", { d: "M169 47C196 50 213 68 242 66S294 37 334 60", strokeWidth: 0.9 }),
      h("path", { d: "M177 49C207 49 221 76 254 69S302 46 331 53", strokeWidth: 0.6, opacity: 0.63 }),
    )];
    for (let i = 0; i < 26; i++) {
      const star = i % 5 === 0;
      const duration = 1.35 + r() * 0.65;
      const delay = -(i / 26) * duration;
      const size = 0.7 + r() * 0.8;
      wake.push(h("g", { class: "rd-dust", style: { animation: `rd-drift ${duration}s linear ${delay}s infinite` } },
        h("g", { transform: `translate(0 ${f1((r() - 0.5) * 13)})` },
          star ? spark(0, 0, size * 3.4, "mbStar .85s ease-in-out infinite", "#fff8e4")
            : h("circle", { r: size, fill: i % 2 ? "#fff3d0" : "#f3ce82" }),
        ),
      ));
    }
    kids.push(h("g", { transform: "translate(-36 0)" }, wake));
  }
  if (gallop) {
    kids.push(h("g", { class: "rd-body" },
      h("g", { transform: "translate(14.4 0) scale(.7 1)" }, deer),
      h("g", { class: "rd-head" }, head),
    ));
  }
  return { kids, viewBox: trail ? "6 -4 336 112" : "6 -4 182 112" };
}

// ── Gorro de Papai Noel (cópia do protótipo, girado aqui dentro) ────────────
// No protótipo o gorro é `translate(98 -31) rotate(-5 25 40) scale(.86)` sobre
// uma logo de 240×118. O giro acontece depois da escala, então em coordenadas
// do gorro o centro do giro é (25/.86, 40/.86). O posicionamento sobre a logo
// fica em GorroLogo.tsx.
const GORRO_VIEWBOX = [-6, -2, 76, 58];
function gorro() {
  return [
    h(
      "defs",
      null,
      h("linearGradient", { id: "vel", x1: 0, y1: 0, x2: 1, y2: 1 }, h("stop", { offset: 0, stopColor: "#c4404c" }), h("stop", { offset: 0.5, stopColor: "#8e2332" }), h("stop", { offset: 1, stopColor: "#4f0e18" })),
      h("linearGradient", { id: "fur", x1: 0, y1: 0, x2: 0, y2: 1 }, h("stop", { offset: 0, stopColor: "#fffdf7" }), h("stop", { offset: 0.55, stopColor: "#f3ecde" }), h("stop", { offset: 1, stopColor: "#d6cab0" })),
      h("radialGradient", { id: "pom", cx: "38%", cy: "32%", r: "70%" }, h("stop", { offset: 0, stopColor: "#ffffff" }), h("stop", { offset: 0.7, stopColor: "#f1e9d8" }), h("stop", { offset: 1, stopColor: "#cdbfa2" })),
      h("filter", { id: "sh", x: "-30%", y: "-30%", width: "160%", height: "170%" }, h("feDropShadow", { dx: 0, dy: 2, stdDeviation: 1.6, floodColor: "#000", floodOpacity: 0.45 })),
    ),
    `<g transform="rotate(-5 ${f1(25 / 0.86)} ${f1(40 / 0.86)})" filter="url(#sh)">` +
      `<path d="M6 38C8 24 18 10 34 7C45 5 54 10 57 21C52 17 46 16 42 19C37 23 38 31 42 38Z" fill="url(#vel)"/>` +
      `<path d="M42 19C38 23 38 31 42 38L35 38C33 30 35 22 42 19Z" fill="#3e0a13" opacity=".5"/>` +
      `<path d="M19 35C23 25 29 17 37 12" fill="none" stroke="#3e0a13" stroke-width="1.4" stroke-linecap="round" opacity=".3"/>` +
      `<path d="M11 32C15 21 24 13 35 9.5" fill="none" stroke="#f19aa0" stroke-width="2.2" stroke-linecap="round" opacity=".38"/>` +
      `<rect x="2" y="33.5" width="46" height="11.5" rx="5.75" fill="url(#fur)"/>` +
      [[5, 34.2, 2.2], [10.5, 33.6, 2.3], [16, 34, 2.1], [21.5, 33.5, 2.3], [27, 34, 2.1], [32.5, 33.6, 2.3], [38, 34.1, 2.1], [43.5, 33.7, 2.2]].map(([cx, cy, rr]) => `<circle cx="${cx}" cy="${cy}" r="${rr}" fill="#fffdf7"/>`).join("") +
      [[6, 44.6, 1.9], [13, 45, 1.8], [20, 44.7, 1.9], [27, 45, 1.8], [34, 44.7, 1.9], [41, 45, 1.8], [46, 44.4, 1.7]].map(([cx, cy, rr]) => `<circle cx="${cx}" cy="${cy}" r="${rr}" fill="#e6dcc6"/>`).join("") +
      `<circle cx="53.6" cy="19.2" r="2.2" fill="#f4ecdc"/><circle cx="60.2" cy="18.8" r="2.1" fill="#f4ecdc"/><circle cx="61" cy="24.6" r="2.1" fill="#e6dcc6"/><circle cx="54" cy="25.4" r="2" fill="#e6dcc6"/>` +
      `<circle cx="57" cy="22" r="5" fill="url(#pom)"/><circle cx="55.4" cy="20.3" r="1.5" fill="#fff"/>` +
      `</g>`,
  ];
}

// ── Saída ───────────────────────────────────────────────────────────────────
const ESTILO =
  "<style>" +
  "@keyframes mbTwinkle{0%,100%{opacity:.42}50%{opacity:1}}" +
  "@keyframes mbStar{0%,100%{opacity:.55;transform:scale(.86)}50%{opacity:1;transform:scale(1)}}" +
  "@keyframes mbLegA{0%{opacity:1}50%{opacity:0}}" +
  "@keyframes mbLegB{0%{opacity:0}50%{opacity:1}}" +
  "@media (prefers-reduced-motion:reduce){*{animation:none!important}}" +
  "</style>";

const ESTILO_RENA = `<style>
  .rd-body { transform-origin: 85px 54px; animation: rd-bound .72s ease-in-out infinite; }
  .rd-head { transform-origin: 42px 53px; animation: rd-nod .72s ease-in-out infinite; }
  .rd-ribbon { transform-origin: 169px 47px; animation: rd-ripple 1.44s ease-in-out infinite; }
  @keyframes rd-front {
    0%, 100% { transform: rotate(16deg); }
    27% { transform: rotate(-35deg); }
    57% { transform: rotate(-65deg) scaleY(.76); }
    81% { transform: rotate(-18deg) scaleY(.85); }
  }
  @keyframes rd-back {
    0%, 100% { transform: rotate(-8deg); }
    30% { transform: rotate(29deg) scaleY(.74); }
    63% { transform: rotate(55deg) scaleY(.83); }
    86% { transform: rotate(9deg); }
  }
  @keyframes rd-bound {
    0%, 100% { transform: translateY(-5px) rotate(4deg); }
    34% { transform: translateY(4px) rotate(-4deg); }
    63% { transform: translateY(2px) rotate(-2deg); }
    84% { transform: translateY(-4px) rotate(2deg); }
  }
  @keyframes rd-nod {
    0%, 100% { transform: rotate(-3deg); }
    38% { transform: rotate(7deg); }
    73% { transform: rotate(-5deg); }
  }
  @keyframes rd-ripple {
    0%, 100% { transform: scaleY(.84); opacity: .76; }
    50% { transform: scaleY(1.17); opacity: 1; }
  }
  @keyframes rd-drift {
    0% { transform: translate(169px, 47px) scale(.52); opacity: 0; }
    12% { opacity: .94; }
    36% { transform: translate(223px, 66px); }
    62% { transform: translate(267px, 63px) scale(.9); opacity: .67; }
    82% { transform: translate(299px, 51px) scale(.68); opacity: .28; }
    100% { transform: translate(336px, 61px) scale(.28); opacity: 0; }
  }
  @media (prefers-reduced-motion: reduce) { .rd-dust { display: none; } }
</style>`;

const tamanhos = [];
function grava(nome, viewBox, filhos, animado) {
  const vb = viewBox.map((v) => String(+v.toFixed(1))).join(" ");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}">${animado ? ESTILO : ""}${nome === "rena" ? ESTILO_RENA : ""}${filhos.flat(Infinity).filter(Boolean).join("")}</svg>\n`;
  writeFileSync(join(PASTA_SVG, nome + ".svg"), svg);
  tamanhos.push([nome, svg.length]);
}

mkdirSync(PASTA_SVG, { recursive: true });
const medidas = { ramos: {}, gorro: GORRO_VIEWBOX };

// Ramos de pinheiro: [nome, parâmetros do protótipo] (intensidade "Completa").
const RAMOS = [
  ["cabecalho-esq", { w: 60, H: 64, seed: 11, corner: "tl", n: 5, spread: [8, 80], len: [26, 44], k: 0.55, orn: [{ x: 14, y: 16, t: "gold", s: 4.5 }], leds: 3 }],
  ["cabecalho-dir", { w: 60, H: 64, seed: 12, corner: "tr", n: 5, spread: [8, 80], len: [26, 44], k: 0.55, orn: [{ x: 15, y: 15, t: "bordo", s: 4.5 }], leds: 3 }],
  ["hero-sup-esq", { w: 340, H: 270, seed: 31, corner: "tl", n: 8, spread: [-4, 92], len: [120, 230], k: 1, leds: 14, orn: [{ x: 118, y: 62, t: "cone", s: 30, a: -55 }, { x: 34, y: 30, t: "bow", s: 30 }, { x: 70, y: 52, t: "gold", s: 17 }, { x: 98, y: 36, t: "bordo", s: 11 }, { x: 44, y: 88, t: "champ", s: 12 }, { x: 84, y: 86, t: "gold", s: 8 }] }],
  ["hero-sup-dir", { w: 340, H: 270, seed: 32, corner: "tr", n: 8, spread: [-4, 92], len: [120, 230], k: 1, leds: 14, orn: [{ x: 60, y: 110, t: "cone", s: 28, a: 20 }, { x: 62, y: 48, t: "bordo", s: 16 }, { x: 92, y: 34, t: "gold", s: 11 }, { x: 36, y: 76, t: "gold", s: 12 }, { x: 88, y: 70, t: "champ", s: 9 }, { x: 140, y: 40, t: "star", s: 8 }] }],
  ["hero-inf-esq", { w: 400, H: 300, seed: 41, corner: "bl", n: 9, spread: [-8, 88], len: [130, 250], k: 1.05, leds: 16, ox: -6, oy: -6, orn: [{ x: 58, y: 70, t: "cone", s: 34, a: 35 }, { x: 96, y: 48, t: "cone", s: 26, a: 70 }, { x: 108, y: 84, t: "gold", s: 18 }, { x: 74, y: 112, t: "bordo", s: 13 }, { x: 140, y: 52, t: "champ", s: 11 }, { x: 40, y: 136, t: "gold", s: 10 }, { x: 150, y: 100, t: "star", s: 9 }] }],
  ["hero-inf-dir", { w: 400, H: 300, seed: 42, corner: "br", n: 9, spread: [-8, 88], len: [130, 250], k: 1.05, leds: 16, ox: -6, oy: -6, orn: [{ x: 126, y: 44, t: "cone", s: 30, a: -60 }, { x: 62, y: 60, t: "bow", s: 38 }, { x: 108, y: 82, t: "bordo", s: 17 }, { x: 80, y: 114, t: "gold", s: 13 }, { x: 44, y: 124, t: "champ", s: 11 }, { x: 150, y: 92, t: "bell", s: 12 }] }],
  ["destaques-titulo", { w: 120, H: 54, seed: 64, corner: "tl", n: 4, spread: [-14, 14], len: [52, 80], k: 0.6, ox: 2, oy: 28, leds: 4, orn: [{ x: 12, y: 28, t: "bordo", s: 6.5 }, { x: 30, y: 20, t: "gold", s: 5 }, { x: 70, y: 10, t: "star", s: 7 }, { x: 98, y: 40, t: "spark", s: 4.5 }] }],
  ["morametrica-sup-esq", { w: 190, H: 190, seed: 71, corner: "tl", n: 7, spread: [-2, 92], len: [70, 130], k: 0.8, leds: 9, ox: 20, oy: 20, orn: [{ x: 38, y: 38, t: "gold", s: 10 }, { x: 70, y: 28, t: "champ", s: 7 }, { x: 30, y: 74, t: "spark", s: 6 }] }],
  ["morametrica-inf-dir", { w: 190, H: 190, seed: 72, corner: "br", n: 7, spread: [-2, 92], len: [70, 130], k: 0.8, leds: 9, ox: 20, oy: 20, orn: [{ x: 38, y: 38, t: "gold", s: 9 }, { x: 74, y: 30, t: "star", s: 7 }] }],
  ["regiao-inf-esq", { w: 220, H: 200, seed: 82, corner: "bl", n: 7, spread: [-6, 88], len: [80, 160], k: 0.85, leds: 9, orn: [{ x: 46, y: 44, t: "bow", s: 26 }, { x: 96, y: 30, t: "gold", s: 10 }, { x: 30, y: 100, t: "bordo", s: 9 }] }],
  ["regiao-sup-dir", { w: 220, H: 200, seed: 83, corner: "tr", n: 7, spread: [-6, 88], len: [80, 160], k: 0.85, leds: 9, orn: [{ x: 50, y: 48, t: "champ", s: 11 }, { x: 92, y: 28, t: "bordo", s: 9 }, { x: 26, y: 96, t: "bell", s: 10 }] }],
  ["por-que-laco", { w: 140, H: 140, seed: 91, corner: "tl", n: 6, spread: [-6, 96], len: [50, 92], k: 0.7, leds: 5, ox: 26, oy: 30, orn: [{ x: 32, y: 34, t: "bow", s: 24 }, { x: 72, y: 26, t: "gold", s: 7 }] }],
  ["por-que-estrela", { w: 46, H: 22, seed: 92, corner: "tl", n: 3, spread: [-10, 10], len: [30, 40], k: 0.45, ox: 0, oy: 12, orn: [{ x: 38, y: 10, t: "star", s: 6 }] }],
  ["imoveis-inf-esq", { w: 300, H: 250, seed: 112, corner: "bl", n: 9, spread: [-8, 88], len: [100, 200], k: 0.95, leds: 13, orn: [{ x: 100, y: 40, t: "cone", s: 26, a: 60 }, { x: 60, y: 50, t: "bow", s: 30 }, { x: 118, y: 72, t: "gold", s: 12 }, { x: 40, y: 120, t: "bordo", s: 11 }, { x: 150, y: 74, t: "spark", s: 7 }] }],
  ["imoveis-inf-dir", { w: 300, H: 250, seed: 113, corner: "br", n: 9, spread: [-8, 88], len: [100, 200], k: 0.95, leds: 13, orn: [{ x: 60, y: 50, t: "bow", s: 30 }, { x: 120, y: 34, t: "champ", s: 12 }, { x: 36, y: 118, t: "gold", s: 11 }, { x: 150, y: 80, t: "bell", s: 11 }] }],
  ["morametrica-pagina-inf-esq", { w: 250, H: 240, seed: 121, corner: "bl", n: 8, spread: [-6, 88], len: [90, 180], k: 0.9, leds: 11, orn: [{ x: 52, y: 46, t: "gold", s: 13 }, { x: 104, y: 32, t: "bordo", s: 9 }, { x: 34, y: 108, t: "star", s: 8 }] }],
  ["morametrica-pagina-inf-dir", { w: 250, H: 240, seed: 122, corner: "br", n: 8, spread: [-6, 88], len: [90, 180], k: 0.9, leds: 11, orn: [{ x: 50, y: 46, t: "bordo", s: 12 }, { x: 102, y: 30, t: "champ", s: 10 }, { x: 30, y: 104, t: "gold", s: 9 }] }],
];

const FOLGA = 6; // sombra dos enfeites e espessura das agulhas
for (const [nome, o] of RAMOS) {
  novaCaixa();
  const { base, brilho } = cluster(o);
  const c = { x0: Math.floor(caixa.x0 - FOLGA), y0: Math.floor(caixa.y0 - FOLGA), x1: Math.ceil(caixa.x1 + FOLGA), y1: Math.ceil(caixa.y1 + FOLGA) };
  caixa = null;
  const vb = [c.x0, c.y0, c.x1 - c.x0, c.y1 - c.y0];
  grava(nome, vb, base, false);
  if (brilho) grava(nome + "-brilho", vb, brilho, true);
  medidas.ramos[nome] = { w: o.w, h: o.H, ...c, brilho: !!brilho };
}

// Guirlanda do rodapé: 1600×150, recortada pelo centro (object-fit: cover).
{
  const { base, brilho } = garland(101);
  grava("guirlanda", [0, 0, 1600, 150], base, false);
  grava("guirlanda-brilho", [0, 0, 1600, 150], brilho, true);
}

// Renas: a do hero galopa e deixa rastro; a dourada fica parada.
{
  const rena = reindeer({ gallop: true });
  grava("rena", rena.viewBox.split(" ").map(Number), rena.kids, true);
  const dourada = reindeer({ trail: false, light: "#f3e3a6", dark: "#b89a45" });
  grava("rena-dourada", dourada.viewBox.split(" ").map(Number), dourada.kids, true);
}

// Enfeites pendurados por fio: desenhados com raio 10, centrados em x=0.
// Quem pisca (estrela) é animado no <img>, cada um no seu ritmo.
for (const [nome, t] of [["bola-ouro", "gold"], ["bola-bordo", "bordo"], ["bola-champanhe", "champ"], ["estrela", "star"]]) {
  const { el } = ornament({ t, s: 10 }, 0, t === "star" ? 2 : 1.5, 0);
  // Estrela sem animação interna: o <img> dela é que pisca.
  const semAnimacao = el.replace(/ style="[^"]*"/, "");
  grava(nome, [-14, -13, 28, 32], [defs(), semAnimacao], false);
}

grava("gorro", GORRO_VIEWBOX, gorro(), false);

writeFileSync(ARQUIVO_MEDIDAS, JSON.stringify(medidas, null, 2) + "\n");

const total = tamanhos.reduce((s, [, n]) => s + n, 0);
for (const [nome, n] of tamanhos) console.log(`${(n / 1024).toFixed(1).padStart(7)} KB  ${nome}.svg`);
console.log(`${(total / 1024).toFixed(1).padStart(7)} KB  total`);
