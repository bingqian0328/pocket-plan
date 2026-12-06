import test from "node:test";
import assert from "node:assert/strict";
import { ADMIN_EMAIL, canRequestAdminLink, isAdminIdentity, normalizeRecipientEmail } from "../lib/auth-policy.ts";
import { createAdminSignInHandler } from "../lib/admin-sign-in.ts";

const origin = "http://127.0.0.1:3001";
const admin = { email: ADMIN_EMAIL, email_confirmed_at: "2026-12-05T00:00:00Z" };
const request = (body = "{}", extraHeaders: Record<string, string> = {}) => new Request(`${origin}/api/auth/admin`, {
  method: "POST", headers: { Origin: origin, "Content-Type": "application/json", ...extraHeaders }, body,
});

test("Email control is available to signed-out visitors and the confirmed admin only", () => {
  assert.equal(canRequestAdminLink(null), true);
  assert.equal(canRequestAdminLink(admin), true);
  assert.equal(isAdminIdentity({ ...admin, email: "BQLIM2004@GMAIL.COM" }), true);
  for (const user of [{ email: ADMIN_EMAIL }, { ...admin, email: "bqlim2004gmail.com" }, { ...admin, email: "other@gmail.com" }, { ...admin, email: "id@telegram.pocket-plan.invalid" }]) {
    assert.equal(isAdminIdentity(user), false);
    assert.equal(canRequestAdminLink(user), false);
  }
});

test("Signed-out requests send only to the fixed admin inbox and current origin", async () => {
  const calls: unknown[] = [];
  const handler = createAdminSignInHandler({ configured: true,
    verifyUser: async () => { throw new Error("Anonymous requests must not impersonate a user"); },
    sendLink: async options => { calls.push(options); return { ok: true }; },
  });
  const response = await handler(request());
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.deepEqual(await response.json(), { ok: true });
  assert.deepEqual(calls, [{ email: ADMIN_EMAIL, redirectTo: origin }]);
});

test("Anonymous callers cannot choose any recipient, including the admin", async () => {
  let sends = 0;
  const handler = createAdminSignInHandler({ configured: true, verifyUser: async () => admin, sendLink: async () => { sends++; return { ok: true }; } });
  for (const email of ["other@gmail.com", ADMIN_EMAIL, "", null, 123]) {
    assert.equal((await handler(request(JSON.stringify({ email })))).status, 401);
  }
  assert.equal(sends, 0);
});

test("Project, redirect, identity overrides and malformed bodies are rejected before sending", async () => {
  let sends = 0;
  const handler = createAdminSignInHandler({ configured: true, verifyUser: async () => admin, sendLink: async () => { sends++; return { ok: true }; } });
  for (const body of [{ email: "other@gmail.com", redirectTo: "https://attacker.example" }, { redirectTo: "https://attacker.example" }, { url: "https://other.supabase.co", key: "fake" }, { user: admin }, null, [], "", "not JSON"]) {
    const response = await handler(request(typeof body === "string" ? body : JSON.stringify(body)));
    assert.equal(response.status, 400);
  }
  assert.equal((await handler(request(' '.repeat(1025)))).status, 413);
  assert.equal(sends, 0);
});

test("Only a verified admin may send to a chosen, normalized recipient", async () => {
  const calls: unknown[] = [];
  const handler = createAdminSignInHandler({ configured: true,
    verifyUser: async token => token === "admin" ? admin : token === "expired" ? null : { ...admin, email: "other@example.com" },
    sendLink: async options => { calls.push(options); return { ok: true }; },
  });
  const body = JSON.stringify({ email: " Friend+Pocketbee@Example.com " });
  assert.equal((await handler(request(body, { Authorization: "Bearer other" }))).status, 403);
  assert.equal((await handler(request(body, { Authorization: "Bearer expired" }))).status, 401);
  assert.deepEqual(calls, []);
  assert.equal((await handler(request(body, { Authorization: "Bearer admin" }))).status, 200);
  assert.deepEqual(calls, [{ email: "friend+pocketbee@example.com", redirectTo: origin }]);
});

test("Recipient validation rejects invalid, oversized and multiple addresses", async () => {
  assert.equal(normalizeRecipientEmail(" Person+tag@Sub.Example.com "), "person+tag@sub.example.com");
  const invalid = [null, 42, {}, "", "no-at-sign", "a@", "a@localhost", "a b@example.com", "a@-example.com", "a@example..com", "a@example.com,other@example.com", "a@example.com\r\nBcc: other@example.com", ".a@example.com", "a..b@example.com", `${"a".repeat(65)}@example.com`, `a@${"b".repeat(64)}.com`, `a@${"b".repeat(60)}.${"b".repeat(60)}.${"b".repeat(60)}.${"b".repeat(60)}.example.com`];
  let sends = 0;
  const handler = createAdminSignInHandler({ configured: true, verifyUser: async () => admin, sendLink: async () => { sends++; return { ok: true }; } });
  for (const email of invalid) {
    assert.equal(normalizeRecipientEmail(email), null);
    assert.equal((await handler(request(JSON.stringify({ email }), { Authorization: "Bearer admin" }))).status, 400);
  }
  assert.equal(sends, 0);
});

test("Cross-origin and non-JSON requests never reach the email provider", async () => {
  const handler = createAdminSignInHandler({ configured: true, verifyUser: async () => admin, sendLink: async () => { throw new Error("Must not send"); } });
  assert.equal((await handler(request("{}", { Origin: "https://attacker.example" }))).status, 403);
  assert.equal((await handler(request("{}", { "Content-Type": "text/plain" }))).status, 415);
  assert.equal((await handler(new Request(`${origin}/api/auth/admin`, { headers: { Origin: origin } }))).status, 405);
  assert.equal((await handler(request("{}", { Host: "attacker.example" }))).status, 403);
  assert.equal((await handler(request("{}", { Origin: `${origin}/redirect` }))).status, 403);
  assert.equal((await handler(new Request("https://pocketbee.example/api/auth/admin", { method: "POST", headers: { Host: "pocketbee.example", Origin: "http://pocketbee.example", "Content-Type": "application/json" }, body: "{}" }))).status, 403);
});

test("A Next internal URL still uses the browser's matching Host and Origin for local redirects", async () => {
  let redirect = "";
  const handler = createAdminSignInHandler({ configured: true, verifyUser: async () => admin, sendLink: async options => { redirect = options.redirectTo; return { ok: true }; } });
  const response = await handler(new Request("http://localhost:3001/api/auth/admin", { method: "POST", headers: { Host: "127.0.0.1:3001", Origin: origin, "Content-Type": "application/json", "X-Forwarded-Host": "attacker.example" }, body: "{}" }));
  assert.equal(response.status, 200);
  assert.equal(redirect, origin);
});

test("Server verifies the session token and rejects other signed-in accounts", async () => {
  let sends = 0;
  const identities = new Map([
    ["admin", admin],
    ["other", { ...admin, email: "other@gmail.com" }],
    ["telegram", { ...admin, email: "id@telegram.pocket-plan.invalid" }],
    ["unconfirmed", { email: ADMIN_EMAIL, email_confirmed_at: "" }],
  ]);
  const handler = createAdminSignInHandler({ configured: true, verifyUser: async token => identities.get(token) ?? null, sendLink: async () => { sends++; return { ok: true }; } });
  for (const token of ["other", "telegram", "unconfirmed"]) assert.equal((await handler(request("{}", { Authorization: `Bearer ${token}` }))).status, 403);
  for (const authorization of ["Bearer expired", "not-a-bearer-token"]) assert.equal((await handler(request("{}", { Authorization: authorization }))).status, 401);
  assert.equal(sends, 0);
  assert.equal((await handler(request("{}", { Authorization: "Bearer admin" }))).status, 200);
  assert.equal(sends, 1);
});

test("Repeated and simultaneous clicks cannot send duplicate emails during cooldown", { timeout: 2000 }, async () => {
  let now = 10_000; let sends = 0; let finish: ((result: { ok: boolean }) => void) | undefined;
  const handler = createAdminSignInHandler({ configured: true, verifyUser: async () => admin, sendLink: async () => { sends++; if (sends === 1) return new Promise<{ ok: boolean }>(resolve => { finish = resolve; }); return { ok: true }; } }, () => now);
  const first = handler(request());
  // Let the streamed request body finish before testing the pending request lock.
  while (!finish) await new Promise(resolve => setImmediate(resolve));
  const simultaneous = await handler(request());
  assert.equal(simultaneous.status, 429);
  finish({ ok: true });
  assert.equal((await first).status, 200);
  const repeated = await handler(request());
  assert.equal(repeated.status, 429);
  assert.equal(repeated.headers.get("retry-after"), "60");
  assert.equal(sends, 1);
  now += 60_000;
  assert.equal((await handler(request())).status, 200);
  assert.equal(sends, 2);
});

test("Anonymous sign-in cannot consume the admin sending cooldown; changing recipients cannot bypass it", async () => {
  let now = 10_000;
  const calls: string[] = [];
  const handler = createAdminSignInHandler({ configured: true, verifyUser: async () => admin, sendLink: async ({ email }) => { calls.push(email); return { ok: true }; } }, () => now);
  assert.equal((await handler(request())).status, 200);
  assert.equal((await handler(request(JSON.stringify({ email: "first@example.com" }), { Authorization: "Bearer admin" }))).status, 200);
  assert.equal((await handler(request(JSON.stringify({ email: "second@example.com" }), { Authorization: "Bearer admin" }))).status, 429);
  now += 60_000;
  assert.equal((await handler(request(JSON.stringify({ email: "second@example.com" }), { Authorization: "Bearer admin" }))).status, 200);
  assert.deepEqual(calls, [ADMIN_EMAIL, "first@example.com", "second@example.com"]);
});

test("Email provider recipient restrictions are explained only to a verified administrator", async () => {
  const handler = createAdminSignInHandler({ configured: true, verifyUser: async () => admin, sendLink: async () => ({ ok: false, recipientNotAuthorized: true }) });
  const anonymous = await handler(request());
  assert.equal(anonymous.status, 503);
  assert.doesNotMatch(JSON.stringify(await anonymous.json()), /Supabase|provider/);
  const invited = await handler(request(JSON.stringify({ email: "friend@example.com" }), { Authorization: "Bearer admin" }));
  assert.equal(invited.status, 503);
  assert.match(JSON.stringify(await invited.json()), /custom email provider/);
});

test("Configuration, provider and session-verification failures fail closed without leaking details", async () => {
  const defaults = { configured: true, verifyUser: async () => admin, sendLink: async () => ({ ok: true }) };
  assert.equal((await createAdminSignInHandler({ ...defaults, configured: false })(request())).status, 503);
  assert.equal((await createAdminSignInHandler({ ...defaults, verifyUser: async () => { throw new Error("private detail"); } })(request("{}", { Authorization: "Bearer admin" }))).status, 401);
  for (const sendLink of [async () => ({ ok: false }), async () => { throw new Error("private provider credentials"); }]) {
    const response = await createAdminSignInHandler({ ...defaults, sendLink })(request());
    assert.equal(response.status, 503);
    assert.doesNotMatch(JSON.stringify(await response.json()), /private/);
  }
  const throttled = await createAdminSignInHandler({ ...defaults, sendLink: async () => ({ ok: false, rateLimited: true }) })(request());
  assert.equal(throttled.status, 429);
  assert.equal(throttled.headers.get("retry-after"), "60");
});
