"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Check, CheckSquare, Loader2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

const REQUIREMENTS = [
  { id: "length", label: "At least 8 characters", test: (value: string) => value.length >= 8 },
  { id: "upper", label: "One uppercase letter", test: (value: string) => /[A-Z]/.test(value) },
  { id: "lower", label: "One lowercase letter", test: (value: string) => /[a-z]/.test(value) },
  { id: "number", label: "One number", test: (value: string) => /\d/.test(value) },
] as const;

export default function ResetPasswordPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>();
  const [token, setToken] = useState("");

  useEffect(() => {
    setToken(new URLSearchParams(window.location.search).get("token") ?? "");
  }, []);

  const checks = useMemo(
    () => REQUIREMENTS.map((req) => ({ ...req, met: req.test(password) })),
    [password]
  );
  const allMet = checks.every((item) => item.met);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!allMet) {
      setError("Password does not meet all requirements");
      return;
    }
    if (password !== confirm) {
      setError("Passwords do not match");
      return;
    }
    if (!token) {
      setError("Open this page from a reset link");
      return;
    }
    setError(undefined);
    setLoading(true);
    const res = await fetch("/api/auth/reset-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token, password }),
    });
    setLoading(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data.error || "Could not update password");
      return;
    }
    toast.success("Password updated");
    router.push("/auth/login");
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
            <h1 className="text-2xl font-semibold tracking-tight">Choose a new password</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Create a strong password to secure your account.
            </p>
          </div>
        </div>

        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          <div className="space-y-1.5">
            <Label htmlFor="password">New password</Label>
            <Input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="new-password"
              placeholder="Enter a new password"
            />
          </div>

          <ul className="space-y-1.5 rounded-lg border border-border bg-muted/40 p-3">
            {checks.map((item) => (
              <li
                key={item.id}
                className={cn(
                  "flex items-center gap-2 text-xs",
                  item.met ? "text-success" : "text-muted-foreground"
                )}
              >
                {item.met ? <Check className="h-3.5 w-3.5" /> : <X className="h-3.5 w-3.5" />}
                {item.label}
              </li>
            ))}
          </ul>

          <div className="space-y-1.5">
            <Label htmlFor="confirm">Confirm password</Label>
            <Input
              id="confirm"
              type="password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              autoComplete="new-password"
              placeholder="Re-enter password"
            />
          </div>

          {error ? <p className="text-sm text-destructive">{error}</p> : null}

          {!token ? (
            <p className="text-sm text-destructive">Request a reset link before choosing a new password.</p>
          ) : null}
          <Button type="submit" className="w-full" disabled={loading || !password || !token}>
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            {loading ? "Updating..." : "Update password"}
          </Button>
        </form>

        <p className="mt-6 text-center text-sm text-muted-foreground">
          <Link href="/auth/login" className="font-medium text-primary hover:underline">
            Back to sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
