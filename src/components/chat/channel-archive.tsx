"use client";

import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

export function ChannelArchive({ orgId, channelId }: { orgId: string; channelId: string }) {
  const router = useRouter();

  async function archive() {
    const res = await fetch(`/api/channels/${channelId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orgId, archived: true }),
    });
    if (!res.ok) {
      toast.error("Could not archive the channel");
      return;
    }
    router.push(`/app/${orgId}/chat`);
    router.refresh();
  }

  return (
    <Button size="sm" variant="outline" onClick={() => void archive()}>
      Archive
    </Button>
  );
}
