"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { signIn } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const requested = searchParams.get("callbackUrl");
  const callbackUrl = requested && requested.startsWith("/") && !requested.startsWith("//") ? requested : "/";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});
  const [loading, setLoading] = useState(false);

  async function authenticate(nextEmail: string, nextPassword: string) {
    setLoading(true);
    setError(null);
    setFieldErrors({});
    const emailValid = /\S+@\S+\.\S+/.test(nextEmail);
    if (!emailValid) {
      setFieldErrors({ email: "Enter a valid email address" });
      setLoading(false);
      return;
    }
    if (!nextPassword) {
      setFieldErrors({ password: "Password is required" });
      setLoading(false);
      return;
    }

    const result = await signIn("credentials", {
      email: nextEmail,
      password: nextPassword,
      redirect: false,
    });
    setLoading(false);
    if (result?.error) {
      if (result.code === "rate_limited") {
        setError("Too many attempts. Try again later.");
        return;
      }
      setError("Invalid email or password");
      setFieldErrors({ password: "Check your password and try again" });
      return;
    }
    router.push(callbackUrl);
    router.refresh();
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    await authenticate(email, password);
  }

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="relative hidden overflow-hidden bg-slate-950 text-white lg:flex lg:flex-col lg:justify-between lg:p-10">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,_#6366f1_0%,_transparent_45%),radial-gradient(circle_at_bottom_right,_#2563eb_0%,_transparent_40%)] opacity-80" />
        <div className="relative">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary text-sm font-bold">TM</div>
          <h1 className="mt-8 text-3xl font-semibold tracking-tight">Task Manager</h1>
          <p className="mt-3 max-w-md text-sm text-white/75">
            Unified work management for teams that need hierarchy, permissions, and real-time collaboration without
            rigid industry templates.
          </p>
        </div>
        <div className="relative rounded-xl border border-white/10 bg-white/5 p-4 text-sm text-white/80">
          Sign in with a registered account. Visitors without an account stay on this page.
        </div>
      </div>

      <div className="flex items-center justify-center bg-background px-6 py-12">
        <div className="w-full max-w-md animate-fade-in">
          <div className="mb-8 lg:hidden">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary text-sm font-bold text-primary-foreground">
              TM
            </div>
          </div>
          <h2 className="text-2xl font-semibold tracking-tight">Sign in</h2>
          <p className="mt-1 text-sm text-muted-foreground">Access your organization workspace</p>

          <form onSubmit={onSubmit} className="mt-8 space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@company.com"
              />
              {fieldErrors.email ? <p className="text-xs text-destructive">{fieldErrors.email}</p> : null}
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="password">Password</Label>
                <Link href="/auth/forgot-password" className="text-xs text-primary hover:underline">
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                />
                <button
                  type="button"
                  className="absolute right-3 top-2 text-xs text-muted-foreground"
                  onClick={() => setShowPassword((v) => !v)}
                >
                  {showPassword ? "Hide" : "Show"}
                </button>
              </div>
              {fieldErrors.password ? <p className="text-xs text-destructive">{fieldErrors.password}</p> : null}
            </div>
            <label className="flex items-center gap-2 text-sm text-muted-foreground">
              <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
              Remember me
            </label>
            {error ? <p className="text-sm text-destructive">{error}</p> : null}
            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? "Signing in..." : "Sign in"}
            </Button>
          </form>

          <p className="mt-6 text-center text-sm text-muted-foreground">
            No account?{" "}
            <Link href="/auth/register" className="font-medium text-primary hover:underline">
              Create one
            </Link>
          </p>
          <p className="mt-8 text-center text-xs text-muted-foreground">Privacy · Terms · Support</p>
        </div>
      </div>
    </div>
  );
}
