"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export function EntityEditor({
  kind,
  id,
  name,
  description,
  color,
  eyebrow,
}: {
  kind: "workspaces" | "spaces" | "folders" | "lists";
  id: string;
  name: string;
  description?: string | null;
  color?: string | null;
  eyebrow?: string;
}) {
  const router = useRouter();
  const [title, setTitle] = useState(name);
  const [details, setDetails] = useState(description ?? "");
  const [swatch, setSwatch] = useState(color || "#6366F1");
  const [saving, setSaving] = useState(false);

  async function save(extra?: { archived?: boolean }) {
    setSaving(true);
    const res = await fetch(`/api/${kind}/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: title.trim(),
        description: details.trim() || null,
        color: swatch,
        ...extra,
      }),
    });
    setSaving(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      toast.error(data.error || "Could not save");
      return;
    }
    toast.success(extra?.archived ? "Archived" : "Saved");
    router.refresh();
  }

  return (
    <div className="space-y-3 rounded-lg border border-border bg-card p-4">
      {eyebrow ? <div className="text-xs text-muted-foreground">{eyebrow}</div> : null}
      <div className="grid gap-3 md:grid-cols-[1fr_auto]">
        <div className="space-y-1.5">
          <Label htmlFor={`${id}-name`}>Name</Label>
          <Input id={`${id}-name`} value={title} onChange={(e) => setTitle(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`${id}-color`}>Color</Label>
          <Input
            id={`${id}-color`}
            type="color"
            value={swatch}
            onChange={(e) => setSwatch(e.target.value)}
            className="h-9 w-16 p-1"
          />
        </div>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`${id}-description`}>Description</Label>
        <Textarea
          id={`${id}-description`}
          value={details}
          onChange={(e) => setDetails(e.target.value)}
          className="min-h-[72px]"
        />
      </div>
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => void save()} disabled={saving || !title.trim()}>
          {saving ? "Saving..." : "Save"}
        </Button>
        <Button
          variant="outline"
          onClick={() => {
            if (window.confirm(`Archive "${title.trim() || name}"? It will disappear from the sidebar.`)) {
              void save({ archived: true });
            }
          }}
        >
          Archive
        </Button>
      </div>
    </div>
  );
}
