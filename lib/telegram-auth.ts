import { createHash, createPublicKey, verify } from "node:crypto";

// Telegram production key: https://core.telegram.org/bots/webapps#validating-data-for-third-party-use
const PRODUCTION_KEY = "e7bf03a2fa4602af4580703d88dda5bb59f32ed8b02a56c187fe7d34caed242d";
export type TelegramIdentity = { id: number; first_name: string };

/** Validate the Ed25519 launch signature. No bot token is needed by the website. */
export function validateTelegramLaunch(raw: string, botId: string, now = Math.floor(Date.now() / 1000), publicKey = PRODUCTION_KEY): TelegramIdentity {
  if (!/^\d{1,20}$/.test(botId) || raw.length > 16384 || !raw) throw new Error("Invalid Telegram launch.");
  const params = new URLSearchParams(raw);
  const seen = new Set<string>();
  for (const [key] of params) {
    if (seen.has(key) || !/^[a-z_]+$/.test(key)) throw new Error("Invalid Telegram launch.");
    seen.add(key);
  }
  const signature = params.get("signature");
  if (!signature || !/^[A-Za-z0-9_-]{86}={0,2}$/.test(signature)) throw new Error("Invalid Telegram signature.");
  const authDate = params.get("auth_date") ?? "";
  if (!/^\d{1,12}$/.test(authDate) || Number(authDate) > now + 30 || now - Number(authDate) > 600) throw new Error("Telegram launch expired. Close and reopen the Mini App.");
  params.delete("hash"); params.delete("signature"); params.sort();
  const message = `${botId}:WebAppData\n${Array.from(params, ([key, value]) => `${key}=${value}`).join("\n")}`;
  const key = createPublicKey({ key: Buffer.concat([Buffer.from("302a300506032b6570032100", "hex"), Buffer.from(publicKey, "hex")]), format: "der", type: "spki" });
  if (!verify(null, Buffer.from(message), key, Buffer.from(signature, "base64url"))) throw new Error("Invalid Telegram signature.");
  let user: TelegramIdentity & { is_bot?: boolean };
  try { user = JSON.parse(params.get("user") ?? "null"); } catch { throw new Error("Invalid Telegram user."); }
  if (!user || !Number.isSafeInteger(user.id) || user.id <= 0 || user.is_bot || typeof user.first_name !== "string" || user.first_name.length > 256) throw new Error("Invalid Telegram user.");
  return { id: user.id, first_name: user.first_name };
}

/** Stable auth UUID, namespaced by bot; never use mutable Telegram usernames. */
export function telegramAccountId(botId: string, telegramId: number): string {
  const bytes = createHash("sha256").update(`pocket-plan:telegram:v1:${botId}:${telegramId}`).digest().subarray(0, 16);
  bytes[6] = (bytes[6] & 15) | 80; bytes[8] = (bytes[8] & 63) | 128;
  const hex = bytes.toString("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
