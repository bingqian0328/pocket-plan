import { createClient } from "@supabase/supabase-js";
import { createAdminSignInHandler } from "../../../../lib/admin-sign-in.ts";

export const runtime = "nodejs";
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const auth = url && key ? createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } }) : null;

export const POST = createAdminSignInHandler({
  configured: !!auth,
  async verifyUser(token) {
    if (!auth) return null;
    const { data, error } = await auth.auth.getUser(token);
    return error ? null : data.user;
  },
  async sendLink({ email, redirectTo }) {
    if (!auth) return { ok: false };
    const { error } = await auth.auth.signInWithOtp({ email, options: { emailRedirectTo: redirectTo, shouldCreateUser: true } });
    return { ok: !error, rateLimited: error?.status === 429, recipientNotAuthorized: error?.code === "email_address_not_authorized" };
  },
});
