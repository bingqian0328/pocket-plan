import { randomBytes } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { telegramAccountId, validateTelegramLaunch } from "@/lib/telegram-auth";

export const runtime = "nodejs";
const headers = { "Cache-Control": "no-store", "Pragma": "no-cache" };
const reply = (body: unknown, status = 200) => Response.json(body, { status, headers });

export async function POST(request: Request) {
  // Browser CSRF defence; signed Telegram data remains the authentication proof.
  if (request.headers.get("origin") !== new URL(request.url).origin) return reply({ error: "Request origin is not allowed." }, 403);
  if (!request.headers.get("content-type")?.startsWith("application/json")) return reply({ error: "Expected JSON." }, 415);
  const botId = process.env.TELEGRAM_BOT_ID;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!botId || !url || !key || !secret) return reply({ error: "Telegram sign-in is not configured yet." }, 503);
  let identity;
  try {
    // Bound bytes while streaming; do not log launch credentials or sessions.
    const reader = request.body?.getReader();
    if (!reader) throw new Error("Missing launch data.");
    let size = 0; const chunks: Uint8Array[] = [];
    while (true) {
      const { done, value } = await reader.read(); if (done) break;
      size += value.length; if (size > 32768) { await reader.cancel(); return reply({ error: "Launch data is too large." }, 413); }
      chunks.push(value);
    }
    const body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    if (typeof body.initData !== "string") throw new Error("Missing launch data.");
    identity = validateTelegramLaunch(body.initData, botId);
  } catch (issue) { return reply({ error: issue instanceof Error ? issue.message : "Invalid Telegram launch." }, 401); }

  try {
    const options = { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } };
    const admin = createClient(url, secret, options);
    const id = telegramAccountId(botId, identity.id);
    const email = `${id}@telegram.pocket-plan.invalid`; // Internal identifier, never a contact address.
    let { data: found } = await admin.auth.admin.getUserById(id);
    if (!found.user) {
      const created = await admin.auth.admin.createUser({ id, email, email_confirm: true, password: randomBytes(48).toString("base64url"), app_metadata: { pocket_provider: "telegram", telegram_id: String(identity.id), telegram_bot_id: botId }, user_metadata: { display_name: identity.first_name } });
      // A simultaneous launch may have created this same identity. Read it again.
      if (created.error) ({ data: found } = await admin.auth.admin.getUserById(id));
      else found = created.data;
    }
    const user = found.user;
    if (!user || user.email !== email || user.app_metadata.pocket_provider !== "telegram" || user.app_metadata.telegram_id !== String(identity.id) || user.app_metadata.telegram_bot_id !== botId) throw new Error("Identity provisioning failed.");
    const { data: link, error: linkError } = await admin.auth.admin.generateLink({ type: "magiclink", email });
    if (linkError || link.user.id !== id || !link.properties.hashed_token) throw new Error("Session creation failed.");
    const auth = createClient(url, key, options);
    const { data, error } = await auth.auth.verifyOtp({ token_hash: link.properties.hashed_token, type: "email" });
    if (error || !data.session || data.user?.id !== id) throw new Error("Session creation failed.");
    return reply({ access_token: data.session.access_token, refresh_token: data.session.refresh_token });
  } catch { return reply({ error: "Could not open your Telegram workspace. Please close and reopen the Mini App." }, 503); }
}
