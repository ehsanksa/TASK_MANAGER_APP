"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { toast } from "sonner";
import { CheckCircle2, Loader2, Rocket } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  clearOnboardingDraft,
  readOnboardingDraft,
  type OnboardingDraft,
} from "@/lib/onboarding-storage";

export default function OnboardingCompletePage() {
  const router = useRouter();
  const { update } = useSession();
  const [draft, setDraft] = useState<OnboardingDraft | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const next = readOnboardingDraft();
    if (!next.organizationName.trim()) {
      router.replace("/onboarding/organization");
      return;
    }
    setDraft(next);
  }, [router]);

  async function finish() {
    if (!draft) return;
    setLoading(true);
    try {
      const res = await fetch("/api/onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          organizationName: draft.organizationName,
          logo: draft.logo,
          size: draft.size,
          workspaceName: draft.workspaceName || `${draft.organizationName} Workspace`,
          workflowTemplate: draft.workflowTemplate,
          inviteEmails: draft.inviteEmails
            .split(/[\n,;]+/)
            .map((email) => email.trim())
            .filter(Boolean),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error || "Could not finish setup");
        return;
      }

      await update({
        orgId: data.orgId,
        orgSlug: data.orgSlug,
        role: data.role,
      });
      clearOnboardingDraft();
      toast.success("Organization ready");
      router.push(data.redirectPath || `/app/${data.orgId}/home`);
      router.refresh();
    } catch {
      toast.error("Could not finish setup");
    } finally {
      setLoading(false);
    }
  }

  if (!draft) {
    return (
      <div className="flex min-h-[220px] items-center justify-center text-muted-foreground">
        <Loader2 className="h-5 w-5 animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <p className="text-xs font-medium uppercase tracking-wide text-primary">Step 5 of 5</p>
        <h1 className="text-2xl font-semibold tracking-tight">You&apos;re ready to go</h1>
        <p className="text-sm text-muted-foreground">
          We&apos;ll create your organization, first workspace, and starter list.
        </p>
      </div>

      <div className="rounded-lg border border-border bg-muted/30 p-5">
        <div className="mb-4 flex items-center gap-2 text-foreground">
          <Rocket className="h-5 w-5 text-primary" />
          <h2 className="font-medium">Setup summary</h2>
        </div>
        <ul className="space-y-2 text-sm">
          <li className="flex items-start gap-2">
            <CheckCircle2 className="mt-0.5 h-4 w-4 text-success" />
            <span>
              Organization: <strong>{draft.organizationName}</strong> ({draft.size})
            </span>
          </li>
          <li className="flex items-start gap-2">
            <CheckCircle2 className="mt-0.5 h-4 w-4 text-success" />
            <span>
              Workspace: <strong>{draft.workspaceName || `${draft.organizationName} Workspace`}</strong>
            </span>
          </li>
          <li className="flex items-start gap-2">
            <CheckCircle2 className="mt-0.5 h-4 w-4 text-success" />
            <span>
              Workflow: <strong className="capitalize">{draft.workflowTemplate || "standard"}</strong>
            </span>
          </li>
          <li className="flex items-start gap-2">
            <CheckCircle2 className="mt-0.5 h-4 w-4 text-success" />
            <span>
              Invites:{" "}
              <strong>
                {draft.inviteEmails
                  .split(/[\n,;]+/)
                  .map((email) => email.trim())
                  .filter(Boolean).length || 0}
              </strong>
            </span>
          </li>
        </ul>
      </div>

      <div className="flex items-center justify-between gap-3 pt-2">
        <Button type="button" variant="ghost" onClick={() => router.push("/onboarding/team")}>
          Back
        </Button>
        <Button type="button" onClick={() => void finish()} disabled={loading}>
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          {loading ? "Creating..." : "Enter Task Manager"}
        </Button>
      </div>
    </div>
  );
}
