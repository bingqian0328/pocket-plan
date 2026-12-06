"use client";

import { useEffect, useId, useState } from "react";
import { Mail } from "lucide-react";
import { ADMIN_EMAIL, canRequestAdminLink, normalizeRecipientEmail, type EmailIdentity } from "@/lib/auth-policy";

export default function AdminEmailSignIn({ user, onRequest }: { user: EmailIdentity | null; onRequest: (recipient?: string) => Promise<void> }) {
  const id = useId();
  const [recipient, setRecipient] = useState("");
  const [sending, setSending] = useState(false);
  const [sentTo, setSentTo] = useState("");
  const [error, setError] = useState("");
  const [secondsLeft, setSecondsLeft] = useState(0);
  useEffect(() => {
    if (!secondsLeft) return;
    const timer = setTimeout(() => setSecondsLeft(value => value - 1), 1000);
    return () => clearTimeout(timer);
  }, [secondsLeft]);
  if (!canRequestAdminLink(user)) return null;
  async function requestLink() {
    if (sending || secondsLeft) return;
    const email = user ? normalizeRecipientEmail(recipient) : ADMIN_EMAIL;
    if (!email) { setError("Enter a valid recipient email address."); return; }
    setSending(true); setError(""); setSentTo("");
    try { await onRequest(user ? email : undefined); setSentTo(email); setSecondsLeft(60); }
    catch (issue) { setError(issue instanceof Error ? issue.message : "Could not request the sign-in email. Please try again."); }
    finally { setSending(false); }
  }
  return <form className="admin-email-sign-in" onSubmit={event => { event.preventDefault(); void requestLink(); }}>
    {user && <>
      <p className="muted" id={`${id}-hint`}>Send someone a secure link to sign in or create their own private pocketbee account.</p>
      <label className="field"><span>Recipient email</span><input type="email" name="recipientEmail" placeholder="person@example.com" value={recipient} onChange={event => { setRecipient(event.target.value); setError(""); }} required maxLength={254} autoCapitalize="none" spellCheck={false} disabled={sending} aria-describedby={`${id}-hint`} aria-invalid={!!error}/></label>
    </>}
    <button type="submit" className="button primary" disabled={sending || secondsLeft > 0}><Mail size={16}/>{sending ? "Requesting email…" : user ? "Send secure sign-in link" : "Admin sign-in"}</button>
    {sentTo && <p className="connection-status" role="status">{user ? `Sign-in / sign-up link requested for ${sentTo}.` : "Check the admin inbox for your sign-in link."}{secondsLeft > 0 && ` You can request another link in ${secondsLeft}s.`}</p>}
    {error && <p className="error-box" role="alert">{error}</p>}
  </form>;
}
