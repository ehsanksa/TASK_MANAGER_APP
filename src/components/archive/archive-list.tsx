"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

export type ArchiveItem = {
  id: string;
  name: string;
  detail: string;
  href?: string;
  restoreUrl: string;
  restoreBody: Record<string, unknown>;
};

export function ArchiveList({ items }: { items: ArchiveItem[] }) {
  const router = useRouter();
  const [pendingId, setPendingId] = useState<string | null>(null);

  async function restore(item: ArchiveItem) {
    setPendingId(item.id);
    const res = await fetch(item.restoreUrl, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(item.restoreBody),
    });
    setPendingId(null);
    if (!res.ok) {
      toast.error("Could not restore this record");
      return;
    }
    toast.success("Restored");
    router.refresh();
  }

  if (!items.length) {
    return (
      <div className="rounded-lg border border-dashed border-border bg-card/50 px-6 py-16 text-center">
        <h3 className="font-semibold">Nothing archived</h3>
        <p className="mt-1 text-sm text-muted-foreground">Archived records from this organization will appear here.</p>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-lg border border-border bg-card">
      {items.map((item) => (
        <div key={`${item.restoreUrl}:${item.id}`} className="flex items-center justify-between gap-3 border-b border-border px-3 py-2.5 last:border-b-0">
          <div className="min-w-0">
            {item.href ? (
              <Link href={item.href} className="truncate text-sm font-medium hover:underline">
                {item.name}
              </Link>
            ) : (
              <div className="truncate text-sm font-medium">{item.name}</div>
            )}
            <div className="truncate text-xs text-muted-foreground">{item.detail}</div>
          </div>
          <Button size="sm" variant="outline" disabled={pendingId === item.id} onClick={() => void restore(item)}>
            Restore
          </Button>
        </div>
      ))}
    </div>
  );
}
