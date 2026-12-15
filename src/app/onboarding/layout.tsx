"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CheckSquare } from "lucide-react";
import { cn } from "@/lib/utils";

const STEPS = [
  { href: "/onboarding/organization", label: "Organization" },
  { href: "/onboarding/workspace", label: "Workspace" },
  { href: "/onboarding/workflow", label: "Workflow" },
  { href: "/onboarding/team", label: "Team" },
  { href: "/onboarding/complete", label: "Ready" },
];

export default function OnboardingLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const currentIndex = Math.max(
    0,
    STEPS.findIndex((step) => pathname.startsWith(step.href))
  );

  return (
    <div className="min-h-screen bg-[linear-gradient(180deg,#eef2ff_0%,#f8fafc_28%,#f8fafc_100%)]">
      <header className="border-b border-border/70 bg-card/80 backdrop-blur">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-6 py-4">
          <Link href="/" className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-md bg-primary text-primary-foreground">
              <CheckSquare className="h-4 w-4" />
            </span>
            <span className="text-sm font-semibold">Task Manager</span>
          </Link>
          <p className="text-xs text-muted-foreground">
            Setup · Step {currentIndex + 1} of {STEPS.length}
          </p>
        </div>
      </header>
      <div className="mx-auto max-w-4xl px-6 py-8">
        <nav aria-label="Onboarding progress" className="mb-8">
          <ol className="grid grid-cols-5 gap-2">
            {STEPS.map((step, index) => {
              const active = index === currentIndex;
              const complete = index < currentIndex;
              return (
                <li key={step.href} className="min-w-0">
                  <div className="flex flex-col gap-2">
                    <div className="h-1.5 overflow-hidden rounded-full bg-border">
                      <div
                        className={cn(
                          "h-full rounded-full transition-all",
                          complete || active ? "bg-primary" : "bg-transparent"
                        )}
                        style={{ width: complete || active ? "100%" : "0%" }}
                      />
                    </div>
                    <span
                      className={cn(
                        "truncate text-[11px] font-medium",
                        active ? "text-foreground" : "text-muted-foreground"
                      )}
                    >
                      {index + 1}. {step.label}
                    </span>
                  </div>
                </li>
              );
            })}
          </ol>
        </nav>
        <div className="animate-fade-in rounded-xl border border-border bg-card p-6 shadow-sm sm:p-8">
          {children}
        </div>
      </div>
    </div>
  );
}
