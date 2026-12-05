import test from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync, sign } from "node:crypto";
import { telegramAccountId, validateTelegramLaunch } from "../lib/telegram-auth.ts";

const { privateKey, publicKey } = generateKeyPairSync("ed25519");
const rawKey = publicKey.export({ format: "der", type: "spki" }).subarray(-32).toString("hex");
const botId = "123456789";
const now = 1800000000;
function launch(user: unknown = { id: 4500000000000, first_name: "Test" }, date = now) {
  const params = new URLSearchParams({ user: JSON.stringify(user), auth_date: String(date), query_id: "test-query" });
  params.sort();
  const message = `${botId}:WebAppData\n${Array.from(params, ([k, v]) => `${k}=${v}`).join("\n")}`;
  params.set("signature", sign(null, Buffer.from(message), privateKey).toString("base64url"));
  params.set("hash", "0".repeat(64));
  return params.toString();
}
test("Telegram signature validates real signed fields and 52-bit user IDs", () => {
  assert.equal(validateTelegramLaunch(launch(), botId, now, rawKey).id, 4500000000000);
});
test("Telegram authentication rejects tampering, other bots and other signing keys", () => {
  assert.throws(() => validateTelegramLaunch(launch().replace("Test", "Attacker"), botId, now, rawKey));
  assert.throws(() => validateTelegramLaunch(launch(), "987654321", now, rawKey));
  assert.throws(() => validateTelegramLaunch(launch(), botId, now));
});
test("Telegram rejects stale, future, duplicate and unsigned launch data", () => {
  assert.throws(() => validateTelegramLaunch(launch(undefined, now - 601), botId, now, rawKey));
  assert.throws(() => validateTelegramLaunch(launch(undefined, now + 31), botId, now, rawKey));
  assert.throws(() => validateTelegramLaunch(launch() + "&auth_date=" + now, botId, now, rawKey));
  assert.throws(() => validateTelegramLaunch("user={}&auth_date=" + now, botId, now, rawKey));
});
test("Telegram rejects invalid users and binds stable accounts to bot and numeric ID", () => {
  for (const user of [null, {}, { id: -1, first_name: "Test" }, { id: "123", first_name: "Test" }, { id: 123, is_bot: true, first_name: "Bot" }]) assert.throws(() => validateTelegramLaunch(launch(user), botId, now, rawKey));
  assert.equal(telegramAccountId(botId, 123), telegramAccountId(botId, 123));
  assert.notEqual(telegramAccountId(botId, 123), telegramAccountId(botId, 124));
  assert.notEqual(telegramAccountId(botId, 123), telegramAccountId("321", 123));
});
