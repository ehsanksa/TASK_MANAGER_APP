"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { readOnboardingDraft, writeOnboardingDraft } from "@/lib/onboarding-storage";

export default function OnboardingTeamPage() {
  const router = useRouter();
  const [inviteEmails, setInviteEmails] = useState("");

  useEffect(() => {
    const draft = readOnboardingDraft();
    if (!draft.organizationName.trim()) {
      router.replace("/onboarding/organization");
      return;
    }
    setInviteEmails(draft.inviteEmails);
  }, [router]);

  function continueNext(emails: string) {
    writeOnboardingDraft({ inviteEmails: emails });
    router.push("/onboarding/complete");
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    continueNext(inviteEmails);
  }

  return (
    <form onSubmit={onSubmit} className="space-y-6">
      <div className="space-y-1">
        <p className="text-xs font-medium uppercase tracking-wide text-primary">Step 4 of 5</p>
        <h1 className="text-2xl font-semibold tracking-tight">Invite teammates</h1>
        <p className="text-sm text-muted-foreground">
          Add emails now or skip and invite people later from settings.
        </p>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="invites">Email addresses</Label>
        <Textarea
          id="invites"
          value={inviteEmails}
          onChange={(e) => setInviteEmails(e.target.value)}
          placeholder={"alex@company.com\nsam@company.com"}
          className="min-h-[140px]"
        />
        <p className="text-xs text-muted-foreground">
          One email per line. Existing accounts join immediately. Others join when they register.
        </p>
      </div>

      <div className="flex items-center justify-between gap-3 pt-2">
        <Button type="button" variant="ghost" onClick={() => router.push("/onboarding/workflow")}>
          Back
        </Button>
        <div className="flex gap-2">
          <Button type="button" variant="outline" onClick={() => continueNext("")}>
            Skip
          </Button>
          <Button type="submit">Continue</Button>
        </div>
      </div>
    </form>
  );
}
