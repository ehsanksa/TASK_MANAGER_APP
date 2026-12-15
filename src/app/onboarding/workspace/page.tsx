"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { readOnboardingDraft, writeOnboardingDraft } from "@/lib/onboarding-storage";

export default function OnboardingWorkspacePage() {
  const router = useRouter();
  const [workspaceName, setWorkspaceName] = useState("");

  useEffect(() => {
    const draft = readOnboardingDraft();
    if (!draft.organizationName.trim()) {
      router.replace("/onboarding/organization");
      return;
    }
    setWorkspaceName(draft.workspaceName || `${draft.organizationName} Workspace`);
  }, [router]);

  function continueNext(name: string) {
    writeOnboardingDraft({ workspaceName: name.trim() });
    router.push("/onboarding/workflow");
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    continueNext(workspaceName || "Company Workspace");
  }

  return (
    <form onSubmit={onSubmit} className="space-y-6">
      <div className="space-y-1">
        <p className="text-xs font-medium uppercase tracking-wide text-primary">Step 2 of 5</p>
        <h1 className="text-2xl font-semibold tracking-tight">Name your first workspace</h1>
        <p className="text-sm text-muted-foreground">
          Workspaces group spaces, folders, and lists for a department or initiative.
        </p>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="workspace-name">Workspace name</Label>
        <Input
          id="workspace-name"
          value={workspaceName}
          onChange={(e) => setWorkspaceName(e.target.value)}
          placeholder="Company Workspace"
          autoFocus
        />
      </div>

      <div className="flex items-center justify-between gap-3 pt-2">
        <Button type="button" variant="ghost" onClick={() => router.push("/onboarding/organization")}>
          Back
        </Button>
        <div className="flex gap-2">
          <Button type="button" variant="outline" onClick={() => continueNext("Company Workspace")}>
            Skip
          </Button>
          <Button type="submit">Continue</Button>
        </div>
      </div>
    </form>
  );
}
