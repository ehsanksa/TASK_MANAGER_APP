"use client";

import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";

export function CreateNodeButton({
  label,
  promptLabel,
  url,
  body,
}: {
  label: string;
  promptLabel: string;
  url: string;
  body: Record<string, string>;
}) {
  const router = useRouter();

  return (
    <Button
      variant="outline"
      size="sm"
      onClick={() => {
        const name = window.prompt(promptLabel);
        if (!name?.trim()) return;
        void (async () => {
          const res = await fetch(url, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ ...body, name: name.trim() }),
          });
          if (!res.ok) {
            toast.error("Could not create");
            return;
          }
          toast.success("Created");
          router.refresh();
        })();
      }}
    >
      <Plus className="h-4 w-4" /> {label}
    </Button>
  );
}
