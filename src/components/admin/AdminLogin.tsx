"use client";

import { useState } from "react";
import Link from "next/link";
import { getBrowserSupabaseClient } from "@/lib/supabase/browser";
import { getSupabaseConfig } from "@/lib/supabase/config";
import { Logo } from "@/components/shared/Logo";

export function AdminLogin() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const configured = Boolean(getSupabaseConfig());

  async function signInWithPassword(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    setError("");
    setSigningIn(true);
    try {
      const response = await fetch("/admin/auth/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim().toLowerCase(), password }),
      });
      const result = await response.json().catch(() => ({})) as { error?: string };
      if (!response.ok) throw new Error(result.error ?? "Could not sign in.");
      setPassword("");
      window.location.assign("/admin");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not sign in.");
    } finally {
      setSigningIn(false);
    }
  }

  async function sendSignInLink(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    setError("");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError("Enter a valid account email to request a sign-in link.");
      return;
    }
    setSending(true);
    try {
      const supabase = getBrowserSupabaseClient();
      const { error: signInError } = await supabase.auth.signInWithOtp({
        email: email.trim().toLowerCase(),
        options: {
          emailRedirectTo: `${window.location.origin}/admin/auth/callback`,
          shouldCreateUser: false,
        },
      });
      if (signInError) throw new Error(signInError.message);
      setMessage("If this address is authorized, a secure sign-in link will arrive by email.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not request a sign-in link.");
    } finally {
      setSending(false);
    }
  }

  return (
    <main id="main" className="container-page flex min-h-[70vh] items-center justify-center py-12">
      <section className="w-full max-w-md border border-sand bg-paper p-6 sm:p-9">
        <Logo />
        <p className="mt-8 text-sm text-leather">Administrator access</p>
        <h1 className="mt-2 font-display text-3xl text-espresso">Sign in to the admin dashboard</h1>
        {!configured ? (
          <div className="mt-6 border border-sand bg-cream p-4 text-sm leading-relaxed text-espresso">
            <strong>Backend setup required.</strong> Add the Supabase project URL and publishable key, run the migrations in
            {" "}<code>supabase/migrations</code>, and allow this callback URL in Supabase Auth. An administrator role must be assigned to your account separately.
          </div>
        ) : null}
        <form className="mt-7 space-y-4" onSubmit={signInWithPassword}>
          <label className="block">
            <span className="field-label">Account email</span>
            <input
              className="field"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="name@example.com"
            />
          </label>
          <label className="block">
            <span className="field-label">Password</span>
            <input
              className="field"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Enter your password"
            />
          </label>
          <button type="submit" className="btn btn-primary w-full" disabled={signingIn || sending || !configured}>
            {signingIn ? "Signing in..." : "Sign in with password"}
          </button>
        </form>
        <div className="my-5 flex items-center gap-3 text-xs uppercase tracking-wider text-ink/45" aria-hidden="true">
          <span className="h-px flex-1 bg-sand" />or<span className="h-px flex-1 bg-sand" />
        </div>
        <form className="space-y-4" onSubmit={sendSignInLink}>
          <button type="submit" className="btn btn-secondary w-full" disabled={sending || signingIn || !configured}>
            {sending ? "Sending secure link..." : "Email me a sign-in link"}
          </button>
        </form>
        {message ? <p className="mt-4 text-sm text-leather" role="status">{message}</p> : null}
        {error ? <p className="mt-4 text-sm text-red-800" role="alert">{error}</p> : null}
        <Link href="/" className="mt-7 inline-block text-sm text-ink/70 underline underline-offset-4">Back to the store</Link>
      </section>
    </main>
  );
}
