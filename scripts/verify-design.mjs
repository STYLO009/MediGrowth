/**
 * Design-token verification (dev-only):
 *  - backdrop blur actually applied on glass surfaces
 *  - WCAG AA contrast for the token pairs used in the UI
 *    (handles rgb/rgba/hex/oklab/oklch, alpha compositing, gradient
 *    backgrounds and gradient-clipped text)
 *
 * Run: node scripts/verify-design.mjs [baseUrl]
 */
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const BASE = process.argv[2] ?? "http://localhost:3000";
const CHROME = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const PORT = 9335;
const PROFILE = mkdtempSync(join(tmpdir(), "mg-design-"));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const chrome = spawn(
  CHROME,
  ["--headless=new", `--remote-debugging-port=${PORT}`, `--user-data-dir=${PROFILE}`,
   "--no-first-run", "--disable-gpu", "--window-size=1440,900", "about:blank"],
  { stdio: "ignore" },
);

async function target() {
  for (let i = 0; i < 50; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${PORT}/json/list`);
      const t = (await res.json()).find((x) => x.type === "page");
      if (t) return t;
    } catch { /* retry */ }
    await sleep(200);
  }
  throw new Error("CDP never came up");
}

const t = await target();
const ws = new WebSocket(t.webSocketDebuggerUrl);
let id = 0;
const pending = new Map();
ws.addEventListener("message", (e) => {
  const d = JSON.parse(e.data);
  if (d.id && pending.has(d.id)) { pending.get(d.id)(d); pending.delete(d.id); }
});
await new Promise((res, rej) => { ws.addEventListener("open", res); ws.addEventListener("error", rej); });
const send = (method, params = {}) => new Promise((resolve) => {
  const i = ++id; pending.set(i, resolve); ws.send(JSON.stringify({ id: i, method, params }));
});

await send("Page.enable");
await send("Runtime.enable");
await send("Page.navigate", { url: BASE });
await sleep(3500);

const ANALYSIS = `(() => {
  // ---- color parsing -------------------------------------------------
  const gam = (x) => {
    x = Math.min(1, Math.max(0, x));
    return x <= 0.0031308 ? 12.92 * x : 1.055 * Math.pow(x, 1 / 2.4) - 0.055;
  };
  const oklabToRgb = (L, a, b, alpha) => {
    const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
    const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
    const s_ = L - 0.0894841775 * a - 1.2914855480 * b;
    const l = l_ * l_ * l_, m = m_ * m_ * m_, s = s_ * s_ * s_;
    return {
      r: gam(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s) * 255,
      g: gam(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s) * 255,
      b: gam(-0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s) * 255,
      a: alpha,
    };
  };
  const nums = (str) => str.split(/[,/\\s]+/).filter(Boolean).map(Number).filter((n) => !Number.isNaN(n));
  const parseColor = (str) => {
    if (!str) return null;
    str = str.trim();
    if (str === "transparent") return { r: 0, g: 0, b: 0, a: 0 };
    let m;
    if ((m = str.match(/^#([0-9a-f]{3,8})$/i))) {
      let h = m[1];
      if (h.length === 3 || h.length === 4) h = h.split("").map((c) => c + c).join("");
      return {
        r: parseInt(h.slice(0, 2), 16), g: parseInt(h.slice(2, 4), 16),
        b: parseInt(h.slice(4, 6), 16), a: h.length >= 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1,
      };
    }
    if ((m = str.match(/^rgba?\\(([^)]+)\\)$/i))) {
      const p = nums(m[1]);
      return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 };
    }
    if ((m = str.match(/^oklab\\(([^)]+)\\)$/i))) {
      const p = nums(m[1]);
      return oklabToRgb(p[0], p[1], p[2], p.length > 3 ? p[3] : 1);
    }
    if ((m = str.match(/^oklch\\(([^)]+)\\)$/i))) {
      const p = nums(m[1]);
      const rad = (p[2] || 0) * Math.PI / 180;
      return oklabToRgb(p[0], (p[1] || 0) * Math.cos(rad), (p[1] || 0) * Math.sin(rad), p.length > 3 ? p[3] : 1);
    }
    if ((m = str.match(/^color\\(srgb\\s+([^)]+)\\)$/i))) {
      const p = nums(m[1]);
      return { r: p[0] * 255, g: p[1] * 255, b: p[2] * 255, a: p.length > 3 ? p[3] : 1 };
    }
    return null;
  };
  const gradientStops = (img) => {
    if (!img || img.indexOf("gradient") === -1) return null;
    const stops = [];
    const re = /(rgba?\\([^)]*\\)|#[0-9a-f]{3,8}|oklab\\([^)]*\\)|oklch\\([^)]*\\)|color\\([^)]*\\))/gi;
    let m;
    while ((m = re.exec(img))) { const c = parseColor(m[1]); if (c) stops.push(c); }
    return stops.length ? stops : null;
  };
  const over = (fg, bg) => ({
    r: fg.r * fg.a + bg.r * (1 - fg.a),
    g: fg.g * fg.a + bg.g * (1 - fg.a),
    b: fg.b * fg.a + bg.b * (1 - fg.a),
    a: 1,
  });
  const lum = (c) => {
    const f = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
  };
  const ratio = (a, b) => {
    const l1 = lum(a), l2 = lum(b);
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  };

  // ---- backdrop candidates (walks ancestors, expands gradient stops) --
  const backdropCandidates = (el, skipSelf) => {
    const chain = [];
    for (let n = el; n; n = n.parentElement) chain.unshift(n);
    let cands = [{ r: 7, g: 10, b: 24, a: 1 }]; // --color-bg fallback
    for (const n of chain) {
      if (skipSelf && n === el) continue;
      const s = getComputedStyle(n);
      const stops = gradientStops(s.backgroundImage);
      if (stops) {
        const next = [];
        for (const c of cands) for (const st of stops) next.push(over({ ...st, a: 1 }, c));
        cands = next;
      }
      const bgc = parseColor(s.backgroundColor);
      if (bgc && bgc.a > 0) cands = cands.map((c) => over(bgc, c));
    }
    return cands;
  };

  const out = { blur: [], contrast: [], unknownColors: [] };

  // 1. Glass surfaces must actually blur what's behind them.
  const glassEls = [
    ["navbar", document.querySelector("header nav.glass")],
    ["agent panel/card", [...document.querySelectorAll("section .glass")][0]],
    ["glass button", document.querySelector("a.glass, button.glass")],
  ];
  for (const [name, el] of glassEls) {
    if (!el) { out.blur.push({ name, ok: false, detail: "missing" }); continue; }
    const s = getComputedStyle(el);
    const bf = s.backdropFilter || s.webkitBackdropFilter || "none";
    out.blur.push({ name, ok: bf.indexOf("blur(16px)") !== -1, detail: bf });
  }

  // 2. WCAG contrast on real text nodes.
  const seen = new Set();
  const els = document.querySelectorAll("p, h1, h2, h3, span, a, button, li, td");
  for (const el of els) {
    const hasText = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    if (!hasText) continue;
    const s = getComputedStyle(el);
    if (s.display === "none" || s.visibility === "hidden") continue;
    if (parseFloat(s.opacity) < 0.5) continue;

    const size = parseFloat(s.fontSize);
    const weight = parseInt(s.fontWeight) || 400;
    const large = size >= 24 || (size >= 18.66 && weight >= 700);
    const need = large ? 3 : 4.5;

    const key = s.color + "|" + size + "|" + (el.textContent || "").slice(0, 24);
    if (seen.has(key)) continue;
    seen.add(key);

    const fgRaw = parseColor(s.color);
    if (!fgRaw) { out.unknownColors.push(s.color); continue; }

    const isClipText = (s.backgroundClip || s.webkitBackgroundClip) === "text";
    const gradientText = fgRaw.a < 0.05 && isClipText;

    let fgCands;
    if (gradientText) fgCands = gradientStops(s.backgroundImage) || [];
    else if (fgRaw.a < 0.05) continue; // fully transparent, not painted text
    else fgCands = [fgRaw];

    const bgCands = backdropCandidates(el, gradientText);
    let worst = Infinity;
    for (const fg0 of fgCands) {
      for (const bg of bgCands) {
        const fg = fg0.a < 1 ? over(fg0, bg) : fg0;
        worst = Math.min(worst, ratio(fg, bg));
      }
    }
    if (fgCands.length && worst < need) {
      out.contrast.push({
        text: (el.textContent || "").trim().slice(0, 50),
        color: s.color, size, weight, ratio: +worst.toFixed(2), need,
      });
    }
  }
  return out;
})()`;

const results = await send("Runtime.evaluate", { returnByValue: true, expression: ANALYSIS });
const { blur, contrast, unknownColors } = results.result.result.value;
let failed = 0;
for (const b of blur) {
  if (!b.ok) failed++;
  console.log(`${b.ok ? "PASS" : "FAIL"}  ${b.name} backdrop blur — ${b.detail}`);
}
if (contrast.length === 0) {
  console.log("PASS  WCAG AA contrast — all sampled text meets its threshold");
} else {
  failed += contrast.length;
  console.log(`FAIL  WCAG AA contrast — ${contrast.length} failing samples:`);
  for (const c of contrast) console.log("      " + JSON.stringify(c));
}
if (unknownColors.length) {
  console.log(`NOTE  unparseable colors skipped: ${JSON.stringify([...new Set(unknownColors)])}`);
}

ws.close();
chrome.kill();
await sleep(1500);
try { rmSync(PROFILE, { recursive: true, force: true }); } catch { /* best effort */ }
process.exit(failed ? 1 : 0);
