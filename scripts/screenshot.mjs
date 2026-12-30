/**
 * Screenshot helper (dev-only): captures the landing page at several
 * viewports so the design can be eyeballed without a manual browser session.
 *
 * Run: node scripts/screenshot.mjs [baseUrl]
 */
import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const BASE = process.argv[2] ?? "http://localhost:3000";
const OUT = join(process.cwd(), "screenshots");
const CHROME = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const PORT = 9334;
const PROFILE = mkdtempSync(join(tmpdir(), "mg-shot-"));
mkdirSync(OUT, { recursive: true });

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
      /* retry */
    }
    await sleep(200);
  }
  throw new Error("CDP endpoint never came up");
}

const target = await getTarget();
const ws = new WebSocket(target.webSocketDebuggerUrl);
let msgId = 0;
const pending = new Map();
ws.addEventListener("message", (event) => {
  const data = JSON.parse(event.data);
  if (data.id && pending.has(data.id)) {
    pending.get(data.id)(data);
    pending.delete(data.id);
  }
});
await new Promise((res, rej) => {
  ws.addEventListener("open", res);
  ws.addEventListener("error", rej);
});
const send = (method, params = {}) =>
  new Promise((resolve) => {
    const id = ++msgId;
    pending.set(id, resolve);
    ws.send(JSON.stringify({ id, method, params }));
  });

await send("Page.enable");
await send("Runtime.enable");

async function shot(name, width, height, scrollY = 0, url = BASE) {
  await send("Emulation.setDeviceMetricsOverride", {
    width,
    height,
    deviceScaleFactor: 1,
    mobile: width < 500,
  });
  await send("Page.navigate", { url });
  await sleep(3000);
  if (scrollY) {
    await send("Runtime.evaluate", { expression: `window.scrollTo(0, ${scrollY})` });
    await sleep(900);
  }
  const res = await send("Page.captureScreenshot", { format: "png" });
  const file = join(OUT, `${name}.png`);
  writeFileSync(file, Buffer.from(res.result.data, "base64"));
  console.log(`saved ${file}`);
}

await shot("desktop-hero", 1440, 900, 0);
await shot("desktop-agents", 1440, 900, 900);
await shot("desktop-workflow", 1440, 900, 1900);
await shot("desktop-dashboard", 1440, 900, 3400);
await shot("desktop-pricing", 1440, 900, 5200);
await shot("mobile-hero", 360, 780, 0);
await shot("tablet-agents", 768, 900, 800);
await shot("login", 1440, 900, 0, `${BASE}/login`);

ws.close();
chrome.kill();
await sleep(1500);
try {
  rmSync(PROFILE, { recursive: true, force: true });
} catch {
  /* best effort */
}
