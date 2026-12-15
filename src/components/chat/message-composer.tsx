"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

export function MessageComposer({ orgId, channelId }: { orgId: string; channelId: string }) {
  const router = useRouter();
  const [body, setBody] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit() {
    const next = body.trim();
    if (!next) {
      toast.error("Write a message first");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`/api/channels/${channelId}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orgId, body: next }),
      });
      if (!res.ok) throw new Error("Failed");
      setBody("");
      router.refresh();
    } catch {
      toast.error("Could not send the message");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      <Textarea
        value={body}
        onChange={(event) => setBody(event.target.value)}
        placeholder="Write a message…"
        aria-label="Message"
        className="min-h-24"
      />
      <div className="flex justify-end">
        <Button type="submit" disabled={loading}>
          {loading ? "Sending…" : "Send"}
        </Button>
      </div>
    </form>
  );
}
