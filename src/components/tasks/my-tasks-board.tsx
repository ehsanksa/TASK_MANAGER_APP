"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { StatusPill } from "@/components/tasks/status-pill";
import { OpenCreateButton } from "@/components/tasks/open-create-button";
import { dateInputValue, isDueToday, isOverdue } from "@/lib/utils";

export type MyTaskItem = {
  id: string;
  title: string;
  priority: string;
  dueDate: string | null;
  completedAt: string | null;
  listName: string;
  location: string;
  status: { id: string; name: string; color: string } | null;
  statuses: { id: string; name: string; category: string }[];
};

const TABS = [
  { id: "assigned", label: "Assigned to me" },
  { id: "created", label: "Created by me" },
  { id: "delegated", label: "Delegated" },
  { id: "following", label: "Following" },
  { id: "personal", label: "Personal" },
  { id: "completed", label: "Completed" },
];

const EMPTY: Record<string, string> = {
  assigned: "Nothing is assigned to you in this organization.",
  created: "You have not created any open tasks.",
  delegated: "You have not assigned open tasks to other people.",
  following: "Follow a task from its details to keep it here.",
  personal: "Personal tasks are ones you created and did not assign to anyone else.",
  completed: "No completed tasks in this view.",
};

export function MyTasksBoard({
  orgId,
  tab,
  group,
  tasks,
}: {
  orgId: string;
  tab: string;
  group?: string;
  tasks: MyTaskItem[];
}) {
  const router = useRouter();
  const [pendingId, setPendingId] = useState<string | null>(null);

  const groups = [
    { key: "overdue", label: "Overdue", items: tasks.filter((task) => isOverdue(task.dueDate, !!task.completedAt)) },
    { key: "today", label: "Today", items: tasks.filter((task) => isDueToday(task.dueDate) && !task.completedAt) },
    {
      key: "upcoming",
      label: "Upcoming",
      items: tasks.filter((task) => task.dueDate && !isDueToday(task.dueDate) && !isOverdue(task.dueDate, !!task.completedAt)),
    },
    { key: "unscheduled", label: "Unscheduled", items: tasks.filter((task) => !task.dueDate && !task.completedAt) },
    { key: "completed", label: "Completed", items: tasks.filter((task) => !!task.completedAt) },
  ];
  const visible = (group ? groups.filter((item) => item.key === group) : groups).filter((item) => item.items.length);

  async function patch(taskId: string, data: Record<string, unknown>) {
    setPendingId(taskId);
    const res = await fetch(`/api/tasks/${taskId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    setPendingId(null);
    if (!res.ok) {
      toast.error("Could not update the task");
      return;
    }
    router.refresh();
  }

  function toggleComplete(task: MyTaskItem) {
    const done = task.statuses.find((status) => status.category === "DONE" || status.category === "CLOSED");
    const open = task.statuses.find((status) => status.category === "NOT_STARTED") ?? task.statuses[0];
    const statusId = task.completedAt ? open?.id : done?.id;
    if (!statusId) {
      toast.error("This list has no status for that change");
      return;
    }
    void patch(task.id, { statusId });
  }

  return (
    <div className="mx-auto max-w-5xl space-y-4 p-4 md:p-6 animate-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">My Tasks</h1>
          <Link href={`/app/${orgId}/archive`} className="text-sm text-muted-foreground hover:text-foreground">
            Archived tasks
          </Link>
        </div>
        <OpenCreateButton label="New task" />
      </div>

      <div className="flex flex-wrap gap-2">
        {TABS.map((item) => (
          <Link
            key={item.id}
            href={`/app/${orgId}/my-tasks?tab=${item.id}`}
            className={`rounded-md px-3 py-1.5 text-sm ${
              tab === item.id ? "bg-accent text-accent-foreground" : "border border-border bg-card hover:bg-muted"
            }`}
          >
            {item.label}
          </Link>
        ))}
      </div>

      {group ? (
        <Link href={`/app/${orgId}/my-tasks?tab=${tab}`} className="inline-block text-sm text-primary hover:underline">
          Show all groups
        </Link>
      ) : null}

      <div className="space-y-5">
        {visible.map((section) => (
          <section key={section.key}>
            <div className="mb-2 flex items-center gap-2">
              <h2 className="text-sm font-semibold">{section.label}</h2>
              <span className="rounded-full bg-muted px-2 text-xs text-muted-foreground">{section.items.length}</span>
            </div>
            <div className="overflow-hidden rounded-lg border border-border bg-card">
              {section.items.map((task) => (
                <div
                  key={task.id}
                  className="flex flex-col gap-2 border-b border-border px-3 py-2.5 last:border-b-0 sm:flex-row sm:items-center"
                >
                  <Checkbox
                    checked={!!task.completedAt}
                    disabled={pendingId === task.id}
                    onCheckedChange={() => toggleComplete(task)}
                    aria-label={task.completedAt ? `Reopen ${task.title}` : `Complete ${task.title}`}
                  />
                  <Link href={`/app/${orgId}/tasks/${task.id}`} className="min-w-0 flex-1">
                    <div className={`truncate text-sm font-medium ${task.completedAt ? "text-muted-foreground line-through" : ""}`}>
                      {task.title}
                    </div>
                    <div className="truncate text-xs text-muted-foreground">
                      {task.location} / {task.listName}
                    </div>
                  </Link>
                  <div className="flex flex-wrap items-center gap-2">
                    <Select value={task.priority} onValueChange={(priority) => void patch(task.id, { priority })}>
                      <SelectTrigger className="h-8 w-[110px]" aria-label={`Priority for ${task.title}`}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="URGENT">Urgent</SelectItem>
                        <SelectItem value="HIGH">High</SelectItem>
                        <SelectItem value="NORMAL">Normal</SelectItem>
                        <SelectItem value="LOW">Low</SelectItem>
                      </SelectContent>
                    </Select>
                    <Input
                      type="date"
                      aria-label={`Due date for ${task.title}`}
                      className="h-8 w-[150px]"
                      value={dateInputValue(task.dueDate)}
                      onChange={(event) => void patch(task.id, { dueDate: event.target.value || null })}
                    />
                    {task.status ? <StatusPill name={task.status.name} color={task.status.color} /> : null}
                  </div>
                </div>
              ))}
            </div>
          </section>
        ))}
        {!visible.length ? (
          <div className="rounded-lg border border-dashed border-border bg-card/50 px-6 py-16 text-center">
            <h3 className="font-semibold">No tasks in this view</h3>
            <p className="mt-1 text-sm text-muted-foreground">{EMPTY[tab] ?? EMPTY.assigned}</p>
          </div>
        ) : null}
      </div>
    </div>
  );
}
