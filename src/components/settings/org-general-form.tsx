"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export function OrgGeneralForm({
  orgId,
  canManage,
  org,
}: {
  orgId: string;
  canManage: boolean;
  org: {
    name: string;
    slug: string;
    description: string | null;
    size: string | null;
    brandColor: string;
  };
}) {
  const router = useRouter();
  const [name, setName] = useState(org.name);
  const [description, setDescription] = useState(org.description ?? "");
  const [size, setSize] = useState(org.size ?? "");
  const [brandColor, setBrandColor] = useState(org.brandColor);
  const [saving, setSaving] = useState(false);

  async function save() {
    setSaving(true);
    const res = await fetch(`/api/organizations/${orgId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        description: description.trim() || null,
        size: size.trim() || null,
        brandColor,
      }),
    });
    setSaving(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      toast.error(data.error || "Could not save organization");
      return;
    }
    toast.success("Organization updated");
    router.refresh();
  }

  return (
    <div className="space-y-4 rounded-lg border border-border bg-card p-4">
      <div className="space-y-1.5">
        <Label htmlFor="org-name">Name</Label>
        <Input id="org-name" value={name} onChange={(e) => setName(e.target.value)} disabled={!canManage} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="org-slug">Slug</Label>
        <Input id="org-slug" value={org.slug} disabled />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="org-size">Size</Label>
        <Input id="org-size" value={size} onChange={(e) => setSize(e.target.value)} disabled={!canManage} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="org-description">Description</Label>
        <Textarea
          id="org-description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          disabled={!canManage}
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="org-color">Brand color</Label>
        <Input
          id="org-color"
          type="color"
          value={brandColor}
          onChange={(e) => setBrandColor(e.target.value)}
          disabled={!canManage}
          className="h-9 w-16 p-1"
        />
      </div>
      {canManage ? (
        <Button onClick={() => void save()} disabled={saving || name.trim().length < 2}>
          {saving ? "Saving..." : "Save organization"}
        </Button>
      ) : (
        <p className="text-sm text-muted-foreground">Only workspace admins and owners can edit these settings.</p>
      )}
    </div>
  );
}
