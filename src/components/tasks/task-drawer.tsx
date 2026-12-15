"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ExternalLink } from "lucide-react";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Separator } from "@/components/ui/separator";
import { TaskCollaboration } from "@/components/tasks/task-collaboration";
import { TaskFollowButton } from "@/components/tasks/task-follow-button";
import { TaskProperties } from "@/components/tasks/task-properties";
import type { TaskRecord, TaskUser } from "@/components/tasks/task-types";

export function TaskDrawer({
  orgId,
  taskId,
  members,
  open,
  onOpenChange,
}: {
  orgId: string;
  taskId: string | null;
  members: TaskUser[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const router = useRouter();
  const [task, setTask] = useState<TaskRecord | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!taskId || !open) return;
    setLoading(true);
    fetch(`/api/tasks/${taskId}`)
      .then(async (res) => {
        if (!res.ok) throw new Error("Failed");
        setTask(await res.json());
      })
      .catch(() => toast.error("Could not load task"))
      .finally(() => setLoading(false));
  }, [taskId, open]);

  async function patch(data: Record<string, unknown>) {
    if (!task) return false;
    const res = await fetch(`/api/tasks/${task.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    if (!res.ok) {
      toast.error("Update failed");
      return false;
    }
    setTask(await res.json());
    router.refresh();
    return true;
  }

  const breadcrumb = task?.list
    ? [
        task.list.folder?.space?.workspace?.name ?? task.list.space?.workspace?.name,
        task.list.folder?.name,
        task.list.name,
      ]
        .filter(Boolean)
        .join(" / ")
    : "";

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="flex w-full flex-col gap-0 overflow-y-auto p-0 sm:max-w-xl">
        <SheetHeader className="border-b border-border p-4 text-left">
          <div className="pr-8">
            <div className="mb-2 text-xs text-muted-foreground">{breadcrumb}</div>
            <SheetTitle className="sr-only">Task details</SheetTitle>
            {loading || !task ? (
              <div className="h-7 w-2/3 animate-pulse rounded bg-muted" />
            ) : (
              <Input
                value={task.title}
                onChange={(e) => setTask({ ...task, title: e.target.value })}
                onBlur={() => patch({ title: task.title })}
                className="h-auto border-0 px-0 text-lg font-semibold shadow-none focus-visible:ring-0"
              />
            )}
          </div>
          {task ? (
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <Button variant="outline" size="sm" asChild>
                <Link href={`/app/${orgId}/tasks/${task.id}`}>
                  <ExternalLink className="h-3.5 w-3.5" /> Open full page
                </Link>
              </Button>
              <TaskFollowButton orgId={orgId} taskId={task.id} />
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  const next = !task.archived;
                  if (next && !window.confirm("Archive this task? You can restore it from Archive.")) return;
                  void patch({ archived: next }).then((saved) => {
                    if (saved && next) onOpenChange(false);
                  });
                }}
              >
                {task.archived ? "Restore" : "Archive"}
              </Button>
            </div>
          ) : null}
        </SheetHeader>

        {!task ? (
          <div className="space-y-3 p-4">
            <div className="h-20 animate-pulse rounded bg-muted" />
            <div className="h-32 animate-pulse rounded bg-muted" />
          </div>
        ) : (
          <div className="space-y-4 p-4">
            <TaskProperties task={task} members={members} onPatch={(data) => void patch(data)} />

            <div className="space-y-1.5">
              <Label>Description</Label>
              <Textarea
                value={task.description ?? ""}
                onChange={(e) => setTask({ ...task, description: e.target.value })}
                onBlur={() => patch({ description: task.description })}
                placeholder="Add a description..."
                className="min-h-[100px]"
              />
            </div>

            <Separator />
            <TaskCollaboration key={task.id} orgId={orgId} task={task} onTask={setTask} />
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
