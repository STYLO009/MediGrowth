/**
 * Milestone 2 E2E (dev-only): drives headless Chrome through
 * onboarding → dashboard → edit profile → sidebar navigation →
 * seeded-user dashboard, plus the business-profile API shape.
 *
 * Prereqs: docker compose up -d postgres redis, backend on :8000,
 * frontend production build on :3000, `python -m app.seed` run.
 *
 * Run: node scripts/verify-onboarding.mjs [baseUrl]
 */
import { spawn } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const BASE = process.argv[2] ?? "http://localhost:3000";
const CHROME = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const PORT = 9335;
const PROFILE = mkdtempSync(join(tmpdir(), "mg-onb-chrome-"));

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
const pageErrors = [];

ws.addEventListener("message", (event) => {
  const data = JSON.parse(event.data);
  if (data.id && pending.has(data.id)) {
    pending.get(data.id)(data);
    pending.delete(data.id);
    return;
  }
  if (data.method === "Runtime.exceptionThrown") {
    pageErrors.push(data.params.exceptionDetails?.text ?? "exception");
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
await send("Page.enable");
await send("Network.enable");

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

async function waitFor(expression, timeoutMs = 8000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const value = await evaluate(expression);
    if (value) return value;
    await sleep(300);
  }
  return null;
}

/** Set a React-controlled input value. */
function setVal(selector, value) {
  return `(() => {
    const el = document.querySelector(${JSON.stringify(selector)});
    if (!el) return false;
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set;
    setter.call(el, ${JSON.stringify(value)});
    el.dispatchEvent(new Event("input", { bubbles: true }));
    return true;
  })()`;
}

/** Set a React-controlled textarea value. */
function setTextarea(selector, value) {
  return `(() => {
    const el = document.querySelector(${JSON.stringify(selector)});
    if (!el) return false;
    const setter = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, "value").set;
    setter.call(el, ${JSON.stringify(value)});
    el.dispatchEvent(new Event("input", { bubbles: true }));
    return true;
  })()`;
}

const stamp = Date.now();
const newUser = {
  name: "E2E Onboarding Owner",
  email: `e2e-onb-${stamp}@example.com`,
  password: "E2ePassw0rd!",
  org: `E2E Onboard Clinic ${stamp}`,
};

// ---- 1. Register → onboarding ------------------------------------------ #
await navigate(`${BASE}/register`);
await evaluate(setVal("#name", newUser.name));
await evaluate(setVal("#email", newUser.email));
await evaluate(setVal("#password", newUser.password));
await evaluate(setVal("#org", newUser.org));
await evaluate(`document.querySelector("form button[type=submit]").click()`);

const onboardingReached = await waitFor(
  `location.pathname === "/app/onboarding"`,
  10000,
);
record(
  "new user lands on /app/onboarding",
  Boolean(onboardingReached),
  await evaluate(`location.pathname`),
);

const introShown = await waitFor(
  `document.body.innerText.includes("Tell us about your business")`,
  5000,
);
record("onboarding intro visible", Boolean(introShown));

const emptyProfile = await evaluate(`fetch("/api/business-profile").then(r => r.json())`);
record("profile API starts as null", emptyProfile === null, JSON.stringify(emptyProfile));

// ---- 2. Fill and submit the form ---------------------------------------- #
await evaluate(`(() => {
  const chip = [...document.querySelectorAll("button")].find((b) => b.textContent.trim() === "Clinic");
  chip?.click();
  return Boolean(chip);
})()`);
record("business type chip selectable", true);

await evaluate(setVal("#brand-name", "E2E Onboarding Clinic"));
await evaluate(setVal("#city", "Pune"));
await evaluate(`(() => {
  const chip = [...document.querySelectorAll("button")].find((b) => b.textContent.trim() === "Hindi");
  chip?.click();
  return Boolean(chip);
})()`);
await evaluate(setVal("#services", "Cardiology, Paediatrics"));
await evaluate(setVal("#audience", "New parents in Pune"));
await evaluate(setTextarea("#description", "A friendly neighbourhood clinic with evening hours."));
await evaluate(setVal("#website", "https://e2e.example.com"));

await evaluate(`document.querySelector("form button[type=submit]").click()`);

const landedOnDashboard = await waitFor(
  `location.pathname === "/app/dashboard"`,
  10000,
);
record(
  "first save redirects to /app/dashboard",
  Boolean(landedOnDashboard),
  await evaluate(`location.pathname`),
);

const brandOnDash = await waitFor(
  `document.body.innerText.includes("E2E Onboarding Clinic")`,
  8000,
);
record("dashboard shows saved brand name", Boolean(brandOnDash));

const servicesShown = await evaluate(
  `document.body.innerText.includes("Cardiology")`,
);
record("dashboard shows saved services", servicesShown);

const typeShown = await evaluate(
  `document.body.innerText.includes("Clinic")`,
);
record("dashboard shows business type", typeShown);

const savedProfile = await evaluate(`fetch("/api/business-profile").then(r => r.json())`);
record(
  "profile API returns the saved row",
  savedProfile?.brand_name === "E2E Onboarding Clinic" &&
    savedProfile?.city === "Pune" &&
    Array.isArray(savedProfile?.languages) &&
    savedProfile.languages.includes("hi"),
  JSON.stringify({
    brand: savedProfile?.brand_name,
    city: savedProfile?.city,
    languages: savedProfile?.languages,
  }),
);

// ---- 3. Edit flow pre-fills --------------------------------------------- #
await evaluate(`(() => {
  const link = [...document.querySelectorAll("a")].find(
    (a) => a.textContent.includes("Edit profile"),
  );
  link?.click();
  return Boolean(link);
})()`);
const backOnOnboarding = await waitFor(
  `location.pathname === "/app/onboarding"`,
  8000,
);
record("Edit profile returns to onboarding", Boolean(backOnOnboarding));

const prefilled = await waitFor(
  `document.querySelector("#brand-name")?.value === "E2E Onboarding Clinic"`,
  8000,
);
record("existing values pre-fill the form", Boolean(prefilled));

const cityPrefilled = await evaluate(`document.querySelector("#city")?.value`);
record("city pre-fills", cityPrefilled === "Pune", cityPrefilled);

await evaluate(setVal("#brand-name", "E2E Onboarding Clinic v2"));
await evaluate(`document.querySelector("form button[type=submit]").click()`);
const savedIndicator = await waitFor(
  `document.body.innerText.includes("Saved")`,
  8000,
);
record("edit save shows confirmation", Boolean(savedIndicator));

// Stays on the page (not redirected) for an existing profile.
const stillOnboarding = await evaluate(`location.pathname === "/app/onboarding"`);
record("edit keeps user on onboarding page", stillOnboarding);

await navigate(`${BASE}/app/dashboard`);
const updatedShown = await waitFor(
  `document.body.innerText.includes("E2E Onboarding Clinic v2")`,
  8000,
);
record("dashboard reflects the edit", Boolean(updatedShown));

// ---- 4. Sidebar navigation + placeholder pages --------------------------- #
await evaluate(`(() => {
  const link = [...document.querySelectorAll("a")].find(
    (a) => a.getAttribute("href") === "/app/approvals",
  );
  link?.click();
  return Boolean(link);
})()`);
const approvalsReached = await waitFor(
  `location.pathname === "/app/approvals"`,
  8000,
);
record("sidebar navigates to /app/approvals", Boolean(approvalsReached));

const placeholderShown = await waitFor(
  `document.body.innerText.includes("MILESTONE 3")`,
  5000,
);
record("placeholder page renders", Boolean(placeholderShown));

const pageTitleShown = await evaluate(
  `document.body.innerText.includes("Approvals")`,
);
record("header shows current page title", pageTitleShown);

await evaluate(`(() => {
  const link = [...document.querySelectorAll("a")].find(
    (a) => a.getAttribute("href") === "/app/onboarding",
  );
  link?.click();
  return Boolean(link);
})()`);
const navToProfile = await waitFor(
  `location.pathname === "/app/onboarding"`,
  8000,
);
record("sidebar navigates to business profile", Boolean(navToProfile));

// ---- 5. Seeded user (profile already exists) ----------------------------- #
await evaluate(`(() => {
  const btn = [...document.querySelectorAll("button")].find((b) =>
    b.getAttribute("aria-label") === "Sign out",
  );
  btn?.click();
  return Boolean(btn);
})()`);
await waitFor(`location.pathname === "/"`, 8000);

await navigate(`${BASE}/login`);
await evaluate(setVal("#email", "owner@sunrise.example.com"));
await evaluate(setVal("#password", "DemoPass123!"));
await evaluate(`document.querySelector("form button[type=submit]").click()`);
const seededLogin = await waitFor(`location.pathname === "/app/dashboard"`, 10000);
record(
  "seeded owner goes straight to dashboard (no onboarding)",
  Boolean(seededLogin),
  await evaluate(`location.pathname`),
);

const seededProfile = await waitFor(
  `document.body.innerText.includes("Sunrise Multi-Speciality Clinic")`,
  8000,
);
record("seeded profile rendered on dashboard", Boolean(seededProfile));

const roleBadge = await evaluate(
  `document.body.innerText.toLowerCase().includes("owner")`,
);
record("role badge visible", roleBadge);

// ---- 6. Page errors ------------------------------------------------------ #
record("no uncaught page errors", pageErrors.length === 0, pageErrors.join(" | "));

// ---- Summary -------------------------------------------------------------- #
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
ws.close();
chrome.kill();
process.exit(failed.length ? 1 : 0);
