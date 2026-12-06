import { ADMIN_EMAIL, isAdminIdentity, normalizeRecipientEmail, type EmailIdentity } from "./auth-policy.ts";

type Dependencies = {
  configured: boolean;
  verifyUser: (token: string) => Promise<EmailIdentity | null>;
  sendLink: (options: { email: string; redirectTo: string }) => Promise<{ ok: boolean; rateLimited?: boolean; recipientNotAuthorized?: boolean }>;
};
const headers = { "Cache-Control": "no-store", "Pragma": "no-cache" };
const reply = (body: unknown, status = 200, extraHeaders = {}) => Response.json(body, { status, headers: { ...headers, ...extraHeaders } });

/** Anonymous requests target the admin. Only a verified admin may choose a recipient. */
export function createAdminSignInHandler(deps: Dependencies, clock = Date.now) {
  const cooldowns = {
    anonymous: { pending: false, nextAllowedAt: 0 },
    admin: { pending: false, nextAllowedAt: 0 },
  };
  return async (request: Request): Promise<Response> => {
    if (request.method !== "POST") return reply({ error: "Use POST." }, 405);
    let origin: string;
    try {
      // Next may expose an internal localhost URL. Compare with the real Host header,
      // never a caller-supplied redirect or an untrusted X-Forwarded-Host value.
      const value = request.headers.get("origin");
      const source = new URL(value ?? "");
      const host = request.headers.get("host") ?? new URL(request.url).host;
      if (!["http:", "https:"].includes(source.protocol) || source.origin !== value || source.host !== host) throw new Error("Origin mismatch");
      if (source.protocol !== "https:" && !["localhost", "127.0.0.1", "[::1]"].includes(source.hostname)) throw new Error("HTTPS required");
      origin = source.origin;
    } catch { return reply({ error: "Request origin is not allowed." }, 403); }
    if (!request.headers.get("content-type")?.startsWith("application/json")) return reply({ error: "Expected JSON." }, 415);
    let hasRecipient = false;
    let requestedEmail: unknown;
    try {
      const reader = request.body?.getReader();
      if (!reader) return reply({ error: "Expected a JSON object." }, 400);
      const chunks: Uint8Array[] = []; let size = 0;
      while (true) {
        const { done, value } = await reader.read(); if (done) break;
        size += value.length;
        if (size > 1024) { await reader.cancel(); return reply({ error: "Request is too large." }, 413); }
        chunks.push(value);
      }
      const body: unknown = JSON.parse(Buffer.concat(chunks).toString("utf8"));
      if (!body || typeof body !== "object" || Array.isArray(body) || Object.keys(body).some(key => key !== "email")) return reply({ error: "Only a recipient email is accepted. Other options are not allowed." }, 400);
      hasRecipient = Object.hasOwn(body, "email");
      if (hasRecipient) requestedEmail = (body as { email: unknown }).email;
    } catch { return reply({ error: "Expected a JSON object." }, 400); }
    if (!deps.configured) return reply({ error: "Admin email sign-in is not configured on this server." }, 503);

    const authorization = request.headers.get("authorization");
    let verifiedAdmin = false;
    if (authorization !== null) {
      const match = /^Bearer (\S+)$/i.exec(authorization);
      if (!match || match[1].length > 8192) return reply({ error: "Please sign in again." }, 401);
      let user: EmailIdentity | null;
      try { user = await deps.verifyUser(match[1]); }
      catch { return reply({ error: "Please sign in again." }, 401); }
      if (!user) return reply({ error: "Please sign in again." }, 401);
      if (!isAdminIdentity(user)) return reply({ error: "Email sign-in is available only to the administrator." }, 403);
      verifiedAdmin = true;
    }

    if (hasRecipient && !verifiedAdmin) return reply({ error: "Sign in as the administrator to send a link to another email address." }, 401);
    const email = hasRecipient ? normalizeRecipientEmail(requestedEmail) : ADMIN_EMAIL;
    if (!email) return reply({ error: "Enter a valid recipient email address." }, 400);

    const cooldown = cooldowns[verifiedAdmin ? "admin" : "anonymous"];
    const retryAfter = Math.max(1, Math.ceil((cooldown.nextAllowedAt - clock()) / 1000));
    if (cooldown.pending || cooldown.nextAllowedAt > clock()) return reply({ error: "Please wait before requesting another sign-in email." }, 429, { "Retry-After": String(cooldown.pending ? 60 : retryAfter) });
    cooldown.pending = true;
    try {
      const result = await deps.sendLink({ email, redirectTo: origin });
      if (!result.ok && result.recipientNotAuthorized && verifiedAdmin) return reply({ error: "Email delivery to this recipient is not enabled. Configure a custom email provider in Supabase before inviting other people." }, 503);
      if (!result.ok) return reply({ error: result.rateLimited ? "Please wait before requesting another sign-in email." : "Could not request the sign-in email. Please try again." }, result.rateLimited ? 429 : 503, result.rateLimited ? { "Retry-After": "60" } : {});
      cooldown.nextAllowedAt = clock() + 60_000;
      return reply({ ok: true });
    } catch { return reply({ error: "Could not request the sign-in email. Please try again." }, 503); }
    finally { cooldown.pending = false; }
  };
}
