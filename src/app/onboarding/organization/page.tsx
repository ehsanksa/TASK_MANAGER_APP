"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Building2, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { readOnboardingDraft, writeOnboardingDraft } from "@/lib/onboarding-storage";

const SIZES = ["Just me", "2-10", "11-50", "51+"] as const;

export default function OnboardingOrganizationPage() {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [organizationName, setOrganizationName] = useState("");
  const [logo, setLogo] = useState<string | null>(null);
  const [size, setSize] = useState<(typeof SIZES)[number]>("Just me");
  const [error, setError] = useState<string>();

  useEffect(() => {
    const draft = readOnboardingDraft();
    setOrganizationName(draft.organizationName);
    setLogo(draft.logo);
    setSize((SIZES.find((item) => item === draft.size) as (typeof SIZES)[number]) || "Just me");
  }, []);

  function onLogoChange(file?: File | null) {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Please upload an image file");
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      toast.error("Logo must be under 2MB");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setLogo(typeof reader.result === "string" ? reader.result : null);
    };
    reader.readAsDataURL(file);
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!organizationName.trim()) {
      setError("Organization name is required");
      return;
    }
    writeOnboardingDraft({
      organizationName: organizationName.trim(),
      logo,
      size,
    });
    router.push("/onboarding/workspace");
  }

  return (
    <form onSubmit={onSubmit} className="space-y-6">
      <div className="space-y-1">
        <p className="text-xs font-medium uppercase tracking-wide text-primary">Step 1 of 5</p>
        <h1 className="text-2xl font-semibold tracking-tight">Create your organization</h1>
        <p className="text-sm text-muted-foreground">
          This is the top-level home for your teams, workspaces, and permissions.
        </p>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="org-name">Organization name</Label>
        <Input
          id="org-name"
          value={organizationName}
          onChange={(e) => {
            setOrganizationName(e.target.value);
            if (error) setError(undefined);
          }}
          placeholder="Acme Operations"
          autoFocus
        />
        {error ? <p className="text-xs text-destructive">{error}</p> : null}
      </div>

      <div className="space-y-2">
        <Label>Logo</Label>
        <div className="flex items-center gap-4">
          <div className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-lg border border-dashed border-border bg-muted/40">
            {logo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={logo} alt="Organization logo" className="h-full w-full object-cover" />
            ) : (
              <Building2 className="h-6 w-6 text-muted-foreground" />
            )}
          </div>
          <div className="space-y-2">
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => onLogoChange(e.target.files?.[0])}
            />
            <Button type="button" variant="outline" onClick={() => fileRef.current?.click()}>
              <Upload className="h-4 w-4" />
              Upload logo
            </Button>
            {logo ? (
              <Button type="button" variant="ghost" size="sm" onClick={() => setLogo(null)}>
                Remove
              </Button>
            ) : (
              <p className="text-xs text-muted-foreground">Optional · PNG or JPG up to 2MB</p>
            )}
          </div>
        </div>
      </div>

      <div className="space-y-2">
        <Label>Organization size</Label>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {SIZES.map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => setSize(option)}
              className={cn(
                "rounded-md border px-3 py-2.5 text-sm transition-colors",
                size === option
                  ? "border-primary bg-accent text-accent-foreground"
                  : "border-border bg-card hover:bg-muted"
              )}
            >
              {option}
            </button>
          ))}
        </div>
      </div>

      <div className="flex justify-end pt-2">
        <Button type="submit">Continue</Button>
      </div>
    </form>
  );
}
