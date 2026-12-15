"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { CheckSquare, Loader2, MailCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string>();
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [resetPath, setResetPath] = useState<string | null>(null);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!email.trim()) {
      setError("Email is required");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError("Enter a valid email");
      return;
    }
    setError(undefined);
    setLoading(true);
    const res = await fetch("/api/auth/forgot-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: email.trim() }),
    });
    setLoading(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data.error || "Could not start a reset");
      return;
    }
    const data = await res.json();
    setResetPath(data.resetPath ?? null);
    setSent(true);
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[linear-gradient(160deg,#eef2ff_0%,#f8fafc_45%,#f1f5f9_100%)] px-6 py-12">
      <div className="w-full max-w-md animate-fade-in rounded-xl border border-border bg-card p-8 shadow-sm">
        <div className="mb-8 space-y-3">
          <div className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <CheckSquare className="h-4 w-4" />
            </span>
            <span className="text-lg font-semibold">Task Manager</span>
          </div>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Reset your password</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Enter your email and we&apos;ll send reset instructions.
            </p>
          </div>
        </div>

        {sent ? (
          <div className="space-y-4 rounded-lg border border-border bg-accent/40 p-5">
            <div className="flex items-center gap-2 text-accent-foreground">
              <MailCheck className="h-5 w-5 text-primary" />
              <h2 className="font-medium">Check your inbox</h2>
            </div>
            <p className="text-sm text-muted-foreground">
              {resetPath
                ? "This app has no mail server, so the reset link is ready here. It expires in one hour."
                : "If an account exists for that email, a reset link is issued. No matching account was found."}
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              {resetPath ? (
                <Button asChild>
                  <Link href={resetPath}>Choose a new password</Link>
                </Button>
              ) : null}
              <Button variant="outline" asChild>
                <Link href="/auth/login">Back to sign in</Link>
              </Button>
            </div>
          </div>
        ) : (
          <form onSubmit={onSubmit} className="space-y-4" noValidate>
            <div className="space-y-1.5">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (error) setError(undefined);
                }}
                placeholder="you@company.com"
                autoComplete="email"
                aria-invalid={Boolean(error)}
              />
              {error ? <p className="text-xs text-destructive">{error}</p> : null}
            </div>
            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              {loading ? "Sending..." : "Send reset link"}
            </Button>
          </form>
        )}

        {!sent ? (
          <p className="mt-6 text-center text-sm text-muted-foreground">
            Remembered it?{" "}
            <Link href="/auth/login" className="font-medium text-primary hover:underline">
              Sign in
            </Link>
          </p>
        ) : null}
      </div>
    </div>
  );
}
