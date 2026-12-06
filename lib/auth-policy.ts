export const ADMIN_EMAIL = "bqlim2004@gmail.com";

export type EmailIdentity = { email?: string; email_confirmed_at?: string };

export function isAdminIdentity(user: EmailIdentity | null | undefined): boolean {
  return !!user?.email_confirmed_at && user.email?.trim().toLowerCase() === ADMIN_EMAIL;
}

export function canRequestAdminLink(user: EmailIdentity | null | undefined): boolean {
  return !user || isAdminIdentity(user);
}

export function normalizeRecipientEmail(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const email = value.trim().toLowerCase();
  if (email.length > 254) return null;
  const parts = email.split("@");
  if (parts.length !== 2) return null;
  const [local, domain] = parts;
  if (!local || local.length > 64 || local.startsWith(".") || local.endsWith(".") || local.includes("..")) return null;
  if (!/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+$/.test(local)) return null;
  const labels = domain.split(".");
  if (labels.length < 2 || labels.some(label => !/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label))) return null;
  return email;
}
