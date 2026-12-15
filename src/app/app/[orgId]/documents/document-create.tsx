"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function DocumentCreate({ orgId }: { orgId: string }) {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit() {
    const next = title.trim();
    if (!next) {
      toast.error("A document needs a title");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/documents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orgId, title: next }),
      });
      if (!res.ok) throw new Error("Failed");
      const document = (await res.json()) as { id: string };
      setTitle("");
      router.push(`/app/${orgId}/documents/${document.id}`);
      router.refresh();
    } catch {
      toast.error("Could not create the document");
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
      <Input
        value={title}
        onChange={(event) => setTitle(event.target.value)}
        placeholder="New document title"
        aria-label="New document title"
        className="max-w-sm"
      />
      <Button type="submit" disabled={loading}>
        {loading ? "Creating…" : "Create"}
      </Button>
    </form>
  );
}
