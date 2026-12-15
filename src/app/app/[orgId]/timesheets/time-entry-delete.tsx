"use client";

import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

export function TimeEntryDelete({ orgId, entryId }: { orgId: string; entryId: string }) {
  const router = useRouter();

  async function remove() {
    const res = await fetch(`/api/time-entries/${entryId}?orgId=${encodeURIComponent(orgId)}`, { method: "DELETE" });
    if (!res.ok) {
      toast.error("Could not remove that entry");
      return;
    }
    router.refresh();
  }

  return (
    <Button size="sm" variant="outline" onClick={() => void remove()}>
      Remove
    </Button>
  );
}
