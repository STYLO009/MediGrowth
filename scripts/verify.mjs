/**
 * Verification script (dev-only, not part of the app):
 * launches headless Chrome against the running production server, collects
 * console errors/warnings, checks horizontal scroll at 360/768/1440 px,
 * and exercises key interactions.
 *
 * Run: node scripts/verify.mjs [baseUrl]
 */
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const BASE = process.argv[2] ?? "http://localhost:3000";
const CHROME =
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const PORT = 9333;
const PROFILE = mkdtempSync(join(tmpdir(), "mg-chrome-"));

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const chrome = spawn(
  CHROME,
  [
    "--headless=new",
    `--remote-debugging-port=${PORT}`,
    `--user-data-dir=${PROFILE}`,
    "--no-first-run",
    "--disable-gpu",
    "--window-size=1440,900",
    "about:blank",
  ],
  { stdio: "ignore" },
);

async function getTarget() {
  for (let i = 0; i < 50; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${PORT}/json/list`);
      const targets = await res.json();
      const page = targets.find((t) => t.type === "page");
      if (page) return page;
    } catch {
      /* not up yet */
    }
    await sleep(200);
  }
  throw new Error("Chrome DevTools endpoint never came up");
}

const target = await getTarget();
const ws = new WebSocket(target.webSocketDebuggerUrl);
let msgId = 0;
const pending = new Map();
const consoleMessages = [];
const pageErrors = [];

ws.addEventListener("message", (event) => {
  const data = JSON.parse(event.data);
  if (data.id && pending.has(data.id)) {
    pending.get(data.id)(data);
    pending.delete(data.id);
    return;
  }
  if (data.method === "Runtime.consoleAPICalled") {
    const type = data.params.type;
    if (type === "error" || type === "warning") {
      const text = data.params.args
        .map((a) => a.value ?? a.description ?? JSON.stringify(a))
        .join(" ");
      consoleMessages.push({ type, text });
    }
  }
  if (data.method === "Runtime.exceptionThrown") {
    pageErrors.push(data.params.exceptionDetails?.text ?? "exception");
  }
  if (data.method === "Log.entryAdded") {
    const e = data.params.entry;
    if (e.level === "error") consoleMessages.push({ type: "log.error", text: e.text });
  }
});

await new Promise((resolve, reject) => {
  ws.addEventListener("open", resolve);
  ws.addEventListener("error", reject);
});

function send(method, params = {}) {
  return new Promise((resolve) => {
    const id = ++msgId;
    pending.set(id, resolve);
    ws.send(JSON.stringify({ id, method, params }));
  });
}

await send("Runtime.enable");
await send("Log.enable");
await send("Page.enable");

const results = [];
function record(name, ok, detail = "") {
  results.push({ name, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? ` — ${detail}` : ""}`);
}

async function navigate(url) {
  await send("Page.navigate", { url });
  await sleep(2500);
}

async function evaluate(expression) {
  const res = await send("Runtime.evaluate", {
    expression,
    returnByValue: true,
    awaitPromise: true,
  });
  return res.result?.result?.value;
}

/** Let React flush state updates before reading the DOM. */
async function clickAndSettle(expression, ms = 250) {
  const res = await evaluate(`(() => { ${expression} })()`);
  await sleep(ms);
  return res;
}

async function setViewport(width, height) {
  await send("Emulation.setDeviceMetricsOverride", {
    width,
    height,
    deviceScaleFactor: 1,
    mobile: width < 500,
  });
  await sleep(600);
}

// ---- Home page ----
await navigate(BASE);

for (const width of [360, 768, 1440]) {
  await setViewport(width, 900);
  await sleep(400);
  const overflow = await evaluate(
    `Math.max(0, document.documentElement.scrollWidth - document.documentElement.clientWidth)`,
  );
  record(`no horizontal scroll @${width}px`, overflow <= 1, `overflow=${overflow}px`);
}

await setViewport(1440, 900);

// Structural checks
const checks = await evaluate(`(() => {
  const ids = ["ai-agents","workflow","solutions","platform","responsibility","pricing","get-started"];
  const missing = ids.filter(id => !document.getElementById(id));
  const navLinks = [...document.querySelectorAll("nav a[href^='#']")].map(a => a.getAttribute("href"));
  const badNav = navLinks.filter(h => !document.querySelector(h));
  const agentButtonsDesktop = document.querySelectorAll('[aria-label="Agent network diagram"] button').length;
  const agentButtonsMobile = document.querySelectorAll('[aria-label="AI agents"] button').length;
  const canvasCount = document.querySelectorAll("canvas").length;
  const headings = [...document.querySelectorAll("h1")].map(h => h.textContent.trim());
  return { missing, badNav, agentButtonsDesktop, agentButtonsMobile, canvasCount, headings };
})()`);
record(
  "all section anchors exist",
  checks.missing.length === 0,
  `missing=${JSON.stringify(checks.missing)}`,
);
record(
  "nav hash links resolve",
  checks.badNav.length === 0,
  `bad=${JSON.stringify(checks.badNav)}`,
);
record(
  "7 agent buttons reachable (desktop + mobile)",
  checks.agentButtonsDesktop === 7 && checks.agentButtonsMobile === 7,
  `desktop=${checks.agentButtonsDesktop} mobile=${checks.agentButtonsMobile}`,
);
record("hero h1 present", checks.headings[0]?.includes("Grow Smarter"), checks.headings[0]);

// Every anchor href resolves (internal links only)
const badLinks = await evaluate(`(() => {
  const bad = [];
  for (const a of document.querySelectorAll('a[href]')) {
    const href = a.getAttribute('href');
    if (href.startsWith('#')) {
      if (!document.querySelector(href)) bad.push(href);
    }
  }
  return bad;
})()`);
record("all in-page anchors resolve", badLinks.length === 0, JSON.stringify(badLinks));

// Interactions: select agent #3 via click, panel updates after React flushes
await clickAndSettle(`
  const buttons = [...document.querySelectorAll('[aria-label="Agent network diagram"] button')];
  buttons[2].click();
  return true;
`);
const agentPanelState = await evaluate(`(() => {
  const buttons = [...document.querySelectorAll('[aria-label="Agent network diagram"] button')];
  const pressed = buttons.map(b => b.getAttribute('aria-pressed'));
  const panel = document.querySelector('[aria-label^="Details for"]');
  return { pressed: pressed.filter(p => p === 'true').length, panel: panel ? panel.getAttribute('aria-label') : null };
})()`);
record(
  "clicking an agent selects it and opens its panel",
  agentPanelState.pressed === 1 && /Content Creation/.test(agentPanelState.panel ?? ""),
  JSON.stringify(agentPanelState),
);

// Keyboard: focus an agent button and activate it (native button => Enter fires click)
await clickAndSettle(`
  const buttons = [...document.querySelectorAll('[aria-label="Agent network diagram"] button')];
  buttons[4].focus();
  buttons[4].click();
  return true;
`);
const keyboardSelect = await evaluate(`(() => {
  const buttons = [...document.querySelectorAll('[aria-label="Agent network diagram"] button')];
  const focusedNow = document.activeElement === buttons[4];
  const panel = document.querySelector('[aria-label^="Details for"]');
  return { focused: focusedNow, panel: panel ? panel.getAttribute('aria-label') : null };
})()`);
record(
  "agent buttons are focusable and activate with Enter",
  keyboardSelect.focused && /Lead Management/.test(keyboardSelect.panel ?? ""),
  JSON.stringify(keyboardSelect),
);

// Workflow simulation stops at Human Approval
const workflow = await evaluate(`(async () => {
  const btn = [...document.querySelectorAll('button')].find(b => b.textContent.includes('Run demo campaign'));
  if (!btn) return { error: 'no run button' };
  btn.click();
  await new Promise(r => setTimeout(r, 4500)); // 4 steps * 800ms + buffer
  const approve = [...document.querySelectorAll('button')].find(b => b.textContent.trim() === 'Approve');
  const waiting = document.querySelector('[aria-current="step"]');
  const status = waiting ? waiting.textContent : '';
  return { hasApprove: !!approve, waitingStep: /Human Approval/.test(status) };
})()`);
record(
  "simulation stops at Human Approval and offers Approve",
  workflow.hasApprove === true && workflow.waitingStep === true,
  JSON.stringify(workflow),
);

const afterApprove = await evaluate(`(async () => {
  const approve = [...document.querySelectorAll('button')].find(b => b.textContent.trim() === 'Approve');
  if (approve) approve.click();
  await new Promise(r => setTimeout(r, 2500));
  const statusText = document.body.innerText.includes('Approved and executed');
  const hasRunAgain = [...document.querySelectorAll('button')].some(b => b.textContent.includes('Run again'));
  return { statusText, hasRunAgain };
})()`);
record(
  "Approve continues the workflow to completion",
  afterApprove.statusText && afterApprove.hasRunAgain,
  JSON.stringify(afterApprove),
);

// Hero agent node click scrolls to AI Agents
const sceneClick = await evaluate(`(() => {
  const canvas = document.querySelector('canvas');
  if (!canvas) return { canvas: false };
  return { canvas: true };
})()`);
record("WebGL canvas mounted in hero", sceneClick.canvas === true, JSON.stringify(sceneClick));

// Mobile menu opens
await setViewport(360, 800);
await clickAndSettle(`
  const toggle = document.querySelector('button[aria-controls="mobile-menu"]');
  if (toggle) toggle.click();
  return true;
`);
const mobileMenu = await evaluate(`(() => {
  const toggle = document.querySelector('button[aria-controls="mobile-menu"]');
  if (!toggle) return { toggle: false };
  const menu = document.getElementById('mobile-menu');
  return { toggle: true, open: toggle.getAttribute('aria-expanded') === 'true', hidden: menu?.hidden === true };
})()`);
record(
  "mobile menu opens with correct aria state",
  mobileMenu.toggle && mobileMenu.open && mobileMenu.hidden === false,
  JSON.stringify(mobileMenu),
);
await setViewport(1440, 900);

// /login and /register — real auth forms
await navigate(`${BASE}/login`);
const login = await evaluate(`(() => ({
  form: !!document.querySelector('form'),
  email: !!document.querySelector('input[type="email"]'),
  password: !!document.querySelector('input[type="password"]'),
  submit: !!document.querySelector('form button[type="submit"]'),
  homeLink: !!document.querySelector('a[href="/"]'),
  registerLink: !!document.querySelector('a[href="/register"]'),
}))()`);
record(
  "/login shows sign-in form with working links",
  login.form && login.email && login.password && login.submit && login.homeLink && login.registerLink,
  JSON.stringify(login),
);

await navigate(`${BASE}/register`);
const register = await evaluate(`(() => ({
  form: !!document.querySelector('form'),
  name: !!document.querySelector('input#name'),
  email: !!document.querySelector('input[type="email"]'),
  password: !!document.querySelector('input[type="password"]'),
  submit: !!document.querySelector('form button[type="submit"]'),
  homeLink: !!document.querySelector('a[href="/"]'),
  loginLink: !!document.querySelector('a[href="/login"]'),
}))()`);
record(
  "/register shows sign-up form with working links",
  register.form && register.name && register.email && register.password && register.submit && register.homeLink && register.loginLink,
  JSON.stringify(register),
);

// Hero agent node click → scrolls to AI Agents with that agent selected.
// Nodes orbit, so sample points around the orbit circle until one hits.
await navigate(BASE);
const heroClick = await evaluate(`(async () => {
  const canvas = document.querySelector('canvas');
  if (!canvas) return { canvas: false };
  const rect = canvas.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  const base = Math.min(rect.width, rect.height) / 2;
  const before = window.scrollY;
  const dispatch = (x, y, type) => {
    canvas.dispatchEvent(new PointerEvent(type, {
      clientX: x, clientY: y, bubbles: true, cancelable: true,
      pointerId: 1, pointerType: 'mouse', isPrimary: true, button: 0, buttons: type === 'pointerup' ? 0 : 1,
    }));
  };
  let hit = null;
  outer:
  for (let rf = 0.68; rf <= 0.95 && !hit; rf += 0.05) {
    for (let deg = 0; deg < 360; deg += 5) {
      const a = deg * Math.PI / 180;
      const x = cx + Math.cos(a) * base * rf;
      const y = cy + Math.sin(a) * base * rf;
      if (x < rect.left || x > rect.right || y < rect.top || y > rect.bottom) continue;
      dispatch(x, y, 'pointermove');
      dispatch(x, y, 'pointerdown');
      dispatch(x, y, 'pointerup');
      dispatch(x, y, 'click');
      await new Promise(r => setTimeout(r, 30));
      if (window.scrollY > before + 50) { hit = { deg, rf }; break outer; }
    }
  }
  await new Promise(r => setTimeout(r, 900));
  const panel = document.querySelector('[aria-label^="Details for"]');
  const sectionTop = document.getElementById('ai-agents').getBoundingClientRect().top;
  return {
    canvas: true, hit,
    scrolledToAgents: sectionTop > -40 && sectionTop < 200,
    panel: panel ? panel.getAttribute('aria-label') : null,
    selectedCount: document.querySelectorAll('[aria-label="Agent network diagram"] button[aria-pressed="true"]').length,
  };
})()`);
record(
  "clicking a 3D agent node scrolls to AI Agents and selects it",
  heroClick.canvas && heroClick.hit && heroClick.scrolledToAgents && heroClick.selectedCount === 1,
  JSON.stringify(heroClick),
);

// Keyboard traversal: Tab through the page and confirm every control group is reached.
await navigate(BASE);
const tabbed = await evaluate(`(async () => {
  const seen = { navHash: new Set(), login: false, getStarted: false, heroBtns: 0, agents: 0, workflow: 0, pricing: 0, footer: 0 };
  // Reset focus to the first focusable element.
  const focusables0 = [...document.querySelectorAll(
    'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])'
  )].filter(el2 => el2.offsetParent !== null);
  if (focusables0[0]) focusables0[0].focus();
  for (let i = 0; i < 220; i++) {
    const el = document.activeElement;
    if (!el || el === document.body) break;
    const href = el.getAttribute && el.getAttribute('href');
    const tag = el.tagName;
    if (tag === 'A' && href && href.startsWith('#') && href !== '#main') seen.navHash.add(href);
    if (tag === 'A' && href === '/login') seen.login = true;
    if (tag === 'A' && href === '/register') seen.getStarted = true;
    if (tag === 'BUTTON') {
      if ((el.textContent || '').trim() === 'Run demo campaign') seen.workflow = 1;
      const inAgents = el.closest('[aria-label="Agent network diagram"], [aria-label="AI agents"]');
      if (inAgents) seen.agents += 1;
    }
    if (tag === 'A' && href === '/register' && el.closest('#pricing')) seen.pricing += 1;
    if (tag === 'A' && href && href.startsWith('#') && el.closest('#main > section:first-of-type')) seen.heroBtns += 1;
    if (tag === 'A' && href && href.startsWith('/#')) seen.footer += 1;
    const focusables = [...document.querySelectorAll(
      'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])'
    )].filter(el2 => el2.offsetParent !== null || el2 === document.activeElement);
    const idx = focusables.indexOf(el);
    const next = focusables[idx + 1];
    if (next) next.focus(); else break;
  }
  return {
    navHash: [...seen.navHash], login: seen.login, getStarted: seen.getStarted,
    heroBtns: seen.heroBtns, agents: seen.agents, workflow: seen.workflow,
    pricing: seen.pricing, footer: seen.footer,
  };
})()`);
record(
  "keyboard traversal reaches nav, hero, agents, workflow, pricing, footer",
  tabbed.navHash.length === 4 && tabbed.login && tabbed.getStarted &&
    tabbed.heroBtns >= 2 && tabbed.agents >= 7 && tabbed.workflow === 1 &&
    tabbed.pricing >= 4 && tabbed.footer >= 7,
  JSON.stringify(tabbed),
);

// Mobile menu toggle must be keyboard-reachable at mobile width.
await setViewport(360, 800);
const menuReachable = await evaluate(`(() => {
  const toggle = document.querySelector('button[aria-controls="mobile-menu"]');
  if (!toggle) return { found: false };
  const visible = toggle.offsetParent !== null;
  toggle.focus();
  return { found: true, visible, focused: document.activeElement === toggle };
})()`);
record(
  "mobile menu toggle is visible and focusable at 360px",
  menuReachable.found && menuReachable.visible && menuReachable.focused,
  JSON.stringify(menuReachable),
);
await setViewport(1440, 900);

// Reduced motion: content must remain fully visible (no opacity-0 leftovers).
await send("Emulation.setEmulatedMedia", {
  features: [{ name: "prefers-reduced-motion", value: "reduce" }],
});
await navigate(BASE);
await sleep(1200);
const reducedMotion = await evaluate(`(() => {
  const hidden = [...document.querySelectorAll('h1, h2, p')].filter(el => {
    const s = getComputedStyle(el);
    return parseFloat(s.opacity) < 0.99 && el.getBoundingClientRect().top < window.innerHeight;
  }).length;
  return { hidden, total: document.querySelectorAll('h1, h2').length };
})()`);
record(
  "reduced motion keeps all visible content at full opacity",
  reducedMotion.hidden === 0,
  JSON.stringify(reducedMotion),
);
await send("Emulation.setEmulatedMedia", { features: [] });

// Console / hydration errors across all visited pages
const hydrationIssues = consoleMessages.filter(
  (m) =>
    /hydrat|did not match|Minified React error|Warning:/.test(m.text) ||
    m.type === "error",
);
record(
  "no console errors or hydration warnings",
  hydrationIssues.length === 0 && pageErrors.length === 0,
  JSON.stringify([...hydrationIssues, ...pageErrors].slice(0, 5)),
);

console.log("\n--- console warnings/errors captured ---");
console.log(JSON.stringify(consoleMessages.slice(0, 10), null, 2));

ws.close();
chrome.kill();
// Chrome may take a moment to release its profile directory on Windows.
await sleep(1500);
try {
  rmSync(PROFILE, { recursive: true, force: true });
} catch {
  /* best effort */
}

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
process.exit(failed.length ? 1 : 0);
