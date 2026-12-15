"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function NamedCreate({
  orgId,
  path,
  label,
  placeholder,
}: {
  orgId: string;
  path: "whiteboards" | "forms";
  label: string;
  placeholder: string;
}) {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit() {
    const next = title.trim();
    if (!next) {
      toast.error(`A ${label.toLowerCase()} needs a title`);
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`/api/${path}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orgId, title: next }),
      });
      if (!res.ok) throw new Error("Failed");
      const created = (await res.json()) as { id: string };
      router.push(`/app/${orgId}/${path}/${created.id}`);
      router.refresh();
    } catch {
      toast.error(`Could not create the ${label.toLowerCase()}`);
    } finally {
      setLoading(false);
    }
  }

  return (
    <form
      className="flex flex-wrap gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      <Input value={title} onChange={(event) => setTitle(event.target.value)} placeholder={placeholder} aria-label={placeholder} className="max-w-sm" />
      <Button type="submit" disabled={loading}>
        {loading ? "Creating…" : "Create"}
      </Button>
    </form>
  );
}
