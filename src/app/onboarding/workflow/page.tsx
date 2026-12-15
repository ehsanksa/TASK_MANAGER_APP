"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { readOnboardingDraft, writeOnboardingDraft } from "@/lib/onboarding-storage";

const TEMPLATES = [
  {
    id: "simple",
    name: "Simple",
    description: "Lightweight flow for personal or small team work.",
    statuses: [
      { name: "To Do", color: "#64748B" },
      { name: "Done", color: "#16A34A" },
    ],
  },
  {
    id: "standard",
    name: "Standard",
    description: "Balanced statuses for most project delivery teams.",
    statuses: [
      { name: "To Do", color: "#64748B" },
      { name: "In Progress", color: "#2563EB" },
      { name: "Review", color: "#F59E0B" },
      { name: "Completed", color: "#16A34A" },
    ],
  },
  {
    id: "agile",
    name: "Agile",
    description: "Backlog-oriented statuses for iterative delivery.",
    statuses: [
      { name: "Backlog", color: "#64748B" },
      { name: "In Progress", color: "#2563EB" },
      { name: "Review", color: "#F59E0B" },
      { name: "Done", color: "#16A34A" },
    ],
  },
] as const;

export default function OnboardingWorkflowPage() {
  const router = useRouter();
  const [template, setTemplate] = useState("standard");

  useEffect(() => {
    const draft = readOnboardingDraft();
    if (!draft.organizationName.trim()) {
      router.replace("/onboarding/organization");
      return;
    }
    setTemplate(draft.workflowTemplate || "standard");
  }, [router]);

  function continueNext(nextTemplate: string) {
    writeOnboardingDraft({ workflowTemplate: nextTemplate });
    router.push("/onboarding/team");
  }

  const selected = TEMPLATES.find((item) => item.id === template) ?? TEMPLATES[1];

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <p className="text-xs font-medium uppercase tracking-wide text-primary">Step 3 of 5</p>
        <h1 className="text-2xl font-semibold tracking-tight">Choose a default workflow</h1>
        <p className="text-sm text-muted-foreground">
          Preview status templates for new lists. You can customize statuses later.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        {TEMPLATES.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTemplate(item.id)}
            className={cn(
              "rounded-lg border p-4 text-left transition-colors",
              template === item.id
                ? "border-primary bg-accent/50"
                : "border-border hover:bg-muted/60"
            )}
          >
            <div className="font-medium">{item.name}</div>
            <p className="mt-1 text-xs text-muted-foreground">{item.description}</p>
          </button>
        ))}
      </div>

      <div className="rounded-lg border border-border bg-muted/30 p-4">
        <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Preview · {selected.name}
        </p>
        <div className="flex flex-wrap gap-2">
          {selected.statuses.map((status) => (
            <span
              key={status.name}
              className="inline-flex items-center gap-2 rounded-md border border-border bg-card px-2.5 py-1.5 text-sm"
            >
              <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: status.color }} />
              {status.name}
            </span>
          ))}
        </div>
      </div>

      <div className="flex items-center justify-between gap-3 pt-2">
        <Button type="button" variant="ghost" onClick={() => router.push("/onboarding/workspace")}>
          Back
        </Button>
        <div className="flex gap-2">
          <Button type="button" variant="outline" onClick={() => continueNext("standard")}>
            Skip
          </Button>
          <Button type="button" onClick={() => continueNext(template)}>
            Continue
          </Button>
        </div>
      </div>
    </div>
  );
}
