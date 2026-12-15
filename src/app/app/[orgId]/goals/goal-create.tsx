"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function GoalCreate({ orgId }: { orgId: string }) {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [target, setTarget] = useState("10");
  const [loading, setLoading] = useState(false);

  async function submit() {
    const next = title.trim();
    const amount = Number(target);
    if (!next || !Number.isInteger(amount) || amount < 1) {
      toast.error("A goal needs a title and a target of at least 1");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/goals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orgId, title: next, target: amount }),
      });
      if (!res.ok) throw new Error("Failed");
      const goal = (await res.json()) as { id: string };
      router.push(`/app/${orgId}/goals/${goal.id}`);
      router.refresh();
    } catch {
      toast.error("Could not create the goal");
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
      <Input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Goal title" aria-label="Goal title" className="max-w-sm" />
      <Input
        type="number"
        min={1}
        value={target}
        onChange={(event) => setTarget(event.target.value)}
        aria-label="Target"
        className="w-28"
      />
      <Button type="submit" disabled={loading}>
        {loading ? "Creating…" : "Create"}
      </Button>
    </form>
  );
}
