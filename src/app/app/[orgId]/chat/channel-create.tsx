"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function ChannelCreate({ orgId }: { orgId: string }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit() {
    const next = name.trim();
    if (!next) {
      toast.error("A channel needs a name");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/channels", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orgId, name: next }),
      });
      if (!res.ok) throw new Error("Failed");
      const channel = (await res.json()) as { id: string };
      setName("");
      router.push(`/app/${orgId}/chat/${channel.id}`);
      router.refresh();
    } catch {
      toast.error("Could not create the channel");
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
        value={name}
        onChange={(event) => setName(event.target.value)}
        placeholder="New channel name"
        aria-label="New channel name"
        className="max-w-sm"
      />
      <Button type="submit" disabled={loading}>
        {loading ? "Creating…" : "Create"}
      </Button>
    </form>
  );
}
