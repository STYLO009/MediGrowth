/**
 * Milestone 1 E2E (dev-only): drives headless Chrome through
 * register → dashboard → logout → failed login → seeded demo login,
 * asserting cookies, API session state and tenant scoping.
 *
 * Prereqs: docker compose up -d postgres redis, backend on :8000,
 * frontend production build on :3000, `python -m app.seed` run.
 *
 * Run: node scripts/verify-auth.mjs [baseUrl]
 */
import { spawn } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const BASE = process.argv[2] ?? "http://localhost:3000";
const CHROME = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const PORT = 9334;
const PROFILE = mkdtempSync(join(tmpdir(), "mg-auth-chrome-"));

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

const stamp = Date.now();
const newUser = {
  name: "E2E Test Owner",
  email: `e2e-${stamp}@example.com`,
  password: "E2ePassw0rd!",
  org: `E2E Clinic ${stamp}`,
};

// ---- 1. Register ---------------------------------------------------- #
await navigate(`${BASE}/register`);
await evaluate(setVal("#name", newUser.name));
await evaluate(setVal("#email", newUser.email));
await evaluate(setVal("#password", newUser.password));
await evaluate(setVal("#org", newUser.org));
await evaluate(`document.querySelector("form button[type=submit]").click()`);

const afterRegister = await waitFor(`location.pathname === "/app/onboarding"`, 10000);
const pathAfterRegister = await evaluate(`location.pathname`);
record(
  "register sends new user to onboarding",
  Boolean(afterRegister),
  pathAfterRegister,
);

const welcome = await waitFor(
  `document.body.innerText.includes(${JSON.stringify(newUser.name)})`,
  8000,
);
record("app shell shows registered user", Boolean(welcome));

const orgShown = await evaluate(
  `document.body.innerText.includes(${JSON.stringify(newUser.org)})`,
);
record("dashboard shows new organisation", Boolean(orgShown));

const roleShown = await evaluate(
  `document.body.innerText.toLowerCase().includes("owner")`,
);
record("app shows owner role", Boolean(roleShown));

// ---- 2. Cookies ------------------------------------------------------ #
const cookies = (await send("Network.getAllCookies")).result.cookies;
const session = cookies.find((c) => c.name === "mg_session");
const csrf = cookies.find((c) => c.name === "csrf_token");
record("session cookie present", Boolean(session));
record("session cookie is HttpOnly", Boolean(session?.httpOnly));
record("session cookie is SameSite=Lax", session?.sameSite === "Lax", session?.sameSite);
record("csrf cookie present", Boolean(csrf));
record("csrf cookie readable by JS", csrf && !csrf.httpOnly);

// ---- 3. Session API through the Next rewrite -------------------------- #
const me = await evaluate(`fetch("/api/auth/me").then(r => r.json())`);
record(
  "/api/auth/me returns the registered user",
  me?.user?.email === newUser.email,
  me?.user?.email,
);
record(
  "/api/auth/me scopes to 1 organisation",
  me?.organisations?.length === 1,
  `count=${me?.organisations?.length}`,
);

// ---- 4. Logout -------------------------------------------------------- #
await evaluate(`(() => {
  const btn = [...document.querySelectorAll("button")].find(
    (b) =>
      b.getAttribute("aria-label") === "Sign out" ||
      b.textContent.includes("Sign out"),
  );
  btn?.click();
  return Boolean(btn);
})()`);
const afterLogout = await waitFor(`location.pathname === "/"`, 8000);
record("logout returns to landing page", Boolean(afterLogout));

const meAfterLogout = await evaluate(
  `fetch("/api/auth/me").then(r => r.status)`,
);
record("session invalid after logout (401)", meAfterLogout === 401, `status=${meAfterLogout}`);

// ---- 5. Wrong password is rejected in the UI -------------------------- #
await navigate(`${BASE}/login`);
await evaluate(setVal("#email", newUser.email));
await evaluate(setVal("#password", "WrongPassword1!"));
await evaluate(`document.querySelector("form button[type=submit]").click()`);
const loginError = await waitFor(
  `document.querySelector('[role="alert"]')?.textContent?.includes("Invalid email or password")`,
  8000,
);
record("wrong password shows server error", Boolean(loginError));

// ---- 6. Seeded demo owner login --------------------------------------- #
await evaluate(setVal("#email", "owner@sunrise.example.com"));
await evaluate(setVal("#password", "DemoPass123!"));
await evaluate(`document.querySelector("form button[type=submit]").click()`);
const seededLogin = await waitFor(`location.pathname === "/app/dashboard"`, 10000);
record("seeded demo owner signs in", Boolean(seededLogin));

const seededText = await waitFor(
  `document.body.innerText.includes("Sunrise Multi-Speciality Clinic")`,
  8000,
);
record("seeded org shown on dashboard", Boolean(seededText));

const orgs = await evaluate(`fetch("/api/organisations").then(r => r.json())`);
const orgNames = Array.isArray(orgs) ? orgs.map((o) => o.name) : [];
record(
  "seeded owner sees only their own organisation",
  orgNames.length === 1 && orgNames[0] === "Sunrise Multi-Speciality Clinic",
  JSON.stringify(orgNames),
);
record(
  "other demo org is invisible (tenant isolation)",
  !orgNames.includes("MedFirst Diagnostics"),
);

// ---- 7. Page errors --------------------------------------------------- #
record("no uncaught page errors", pageErrors.length === 0, pageErrors.join(" | "));

// ---- Summary ---------------------------------------------------------- #
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
ws.close();
chrome.kill();
process.exit(failed.length ? 1 : 0);
