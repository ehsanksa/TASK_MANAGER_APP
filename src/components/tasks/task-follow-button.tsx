"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Star } from "lucide-react";
import { Button } from "@/components/ui/button";

export function TaskFollowButton({ orgId, taskId }: { orgId: string; taskId: string }) {
  const router = useRouter();
  const [saved, setSaved] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/favorites?orgId=${orgId}&targetType=task&targetId=${taskId}`)
      .then(async (res) => {
        if (!res.ok) return;
        const data = (await res.json()) as { saved?: boolean };
        if (!cancelled) setSaved(!!data.saved);
      })
      .finally(() => {
        if (!cancelled) setReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, [orgId, taskId]);

  async function toggle() {
    const res = await fetch("/api/favorites", {
      method: saved ? "DELETE" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orgId, targetType: "task", targetId: taskId }),
    });
    if (!res.ok) {
      toast.error(saved ? "Could not unfollow this task" : "Could not follow this task");
      return;
    }
    setSaved(!saved);
    toast.success(saved ? "Removed from Following" : "Added to Following");
    router.refresh();
  }

  return (
    <Button type="button" variant={saved ? "secondary" : "outline"} size="sm" onClick={() => void toggle()} disabled={!ready}>
      <Star className={`h-3.5 w-3.5 ${saved ? "fill-current" : ""}`} />
      {saved ? "Following" : "Follow"}
    </Button>
  );
}
