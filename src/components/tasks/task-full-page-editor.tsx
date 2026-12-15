"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { TaskCollaboration } from "@/components/tasks/task-collaboration";
import { TaskFollowButton } from "@/components/tasks/task-follow-button";
import { TaskProperties } from "@/components/tasks/task-properties";
import type { TaskRecord, TaskUser } from "@/components/tasks/task-types";

export function TaskFullPageEditor({
  orgId,
  task: initial,
  members,
}: {
  orgId: string;
  task: TaskRecord;
  members: TaskUser[];
}) {
  const router = useRouter();
  const [task, setTask] = useState(initial);

  async function patch(data: Record<string, unknown>) {
    const res = await fetch(`/api/tasks/${task.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    if (!res.ok) {
      toast.error("Could not save changes");
      return false;
    }
    setTask(await res.json());
    router.refresh();
    return true;
  }

  return (
    <div className="space-y-4 rounded-lg border border-border bg-card p-4">
      <Input
        value={task.title}
        onChange={(e) => setTask({ ...task, title: e.target.value })}
        onBlur={() => patch({ title: task.title })}
        className="h-auto border-0 px-0 text-2xl font-semibold shadow-none focus-visible:ring-0"
      />
      <div className="flex flex-wrap items-center gap-2">
        <TaskFollowButton orgId={orgId} taskId={task.id} />
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => {
            const next = !task.archived;
            if (next && !window.confirm("Archive this task? You can restore it from Archive.")) return;
            void patch({ archived: next }).then((saved) => {
              if (saved && next) router.push(`/app/${orgId}/archive`);
            });
          }}
        >
          {task.archived ? "Restore" : "Archive"}
        </Button>
      </div>
      <TaskProperties task={task} members={members} onPatch={(data) => void patch(data)} />
      <div className="space-y-1.5">
        <Label>Description</Label>
        <Textarea
          value={task.description ?? ""}
          onChange={(e) => setTask({ ...task, description: e.target.value })}
          onBlur={() => patch({ description: task.description })}
          className="min-h-[140px]"
          placeholder="Describe the work..."
        />
      </div>
      <p className="text-xs text-muted-foreground">Changes to title and description save when you leave the field.</p>
      <TaskCollaboration key={task.id} orgId={orgId} task={task} onTask={setTask} />
    </div>
  );
}
