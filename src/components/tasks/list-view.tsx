"use client";

import { useMemo, useState } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { formatDate, isOverdue, parseTags } from "@/lib/utils";
import { AssigneeAvatars } from "@/components/tasks/assignee-avatars";
import { PriorityBadge } from "@/components/tasks/priority-badge";
import { StatusPill } from "@/components/tasks/status-pill";
import type { TaskRecord } from "@/components/tasks/task-types";

export function ListView({
  tasks,
  selectedIds,
  onToggleSelect,
  onOpenTask,
  onToggleComplete,
}: {
  tasks: TaskRecord[];
  selectedIds: string[];
  onToggleSelect: (id: string) => void;
  onOpenTask: (id: string) => void;
  onToggleComplete: (task: TaskRecord) => void;
}) {
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const roots = useMemo(() => tasks.filter((t) => !t.parentId), [tasks]);

  return (
    <div className="overflow-hidden rounded-lg border border-border bg-card">
      <div className="grid grid-cols-[40px_minmax(220px,1.6fr)_140px_120px_120px_120px] gap-2 border-b border-border bg-muted/40 px-3 py-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        <span />
        <span>Name</span>
        <span>Status</span>
        <span>Assignees</span>
        <span>Priority</span>
        <span>Due</span>
      </div>
      <div>
        {roots.map((task) => {
          const hasSubtasks = (task.subtasks?.length ?? 0) > 0;
          const open = expanded[task.id];
          const overdue = isOverdue(task.dueDate, !!task.completedAt);
          return (
            <div key={task.id}>
              <div
                className="grid cursor-pointer grid-cols-[40px_minmax(220px,1.6fr)_140px_120px_120px_120px] items-center gap-2 border-b border-border px-3 py-2 text-sm hover:bg-muted/40"
                onClick={() => onOpenTask(task.id)}
              >
                <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                  <Checkbox
                    checked={selectedIds.includes(task.id)}
                    onCheckedChange={() => onToggleSelect(task.id)}
                  />
                </div>
                <div className="flex min-w-0 items-center gap-1">
                  {hasSubtasks ? (
                    <button
                      type="button"
                      className="rounded p-0.5 hover:bg-muted"
                      onClick={(e) => {
                        e.stopPropagation();
                        setExpanded((prev) => ({ ...prev, [task.id]: !prev[task.id] }));
                      }}
                    >
                      {open ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
                    </button>
                  ) : (
                    <span className="w-4" />
                  )}
                  <button
                    type="button"
                    className="mr-1 flex h-4 w-4 items-center justify-center rounded-full border border-border text-[10px] hover:bg-muted"
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleComplete(task);
                    }}
                    aria-label="Toggle complete"
                  >
                    {task.completedAt ? "✓" : ""}
                  </button>
                  <div className="min-w-0">
                    <div className="truncate font-medium">{task.title}</div>
                    {parseTags(task.tags).length ? (
                      <div className="mt-0.5 flex gap-1">
                        {parseTags(task.tags).slice(0, 2).map((tag) => (
                          <span key={tag} className="rounded bg-muted px-1.5 text-[10px] text-muted-foreground">
                            {tag}
                          </span>
                        ))}
                      </div>
                    ) : null}
                  </div>
                </div>
                <div>{task.status ? <StatusPill name={task.status.name} color={task.status.color} /> : "—"}</div>
                <div>
                  <AssigneeAvatars assignees={task.assignees} />
                </div>
                <div>
                  <PriorityBadge priority={task.priority} />
                </div>
                <div className={overdue ? "font-medium text-destructive" : "text-muted-foreground"}>
                  {formatDate(task.dueDate) ?? "—"}
                </div>
              </div>
              {open
                ? task.subtasks?.map((sub) => (
                    <div
                      key={sub.id}
                      className="grid cursor-pointer grid-cols-[40px_minmax(220px,1.6fr)_140px_120px_120px_120px] items-center gap-2 border-b border-border bg-muted/20 px-3 py-2 text-sm hover:bg-muted/40"
                      onClick={() => onOpenTask(sub.id)}
                    >
                      <span />
                      <div className="truncate pl-8 text-muted-foreground">{sub.title}</div>
                      <div>{sub.status ? <StatusPill name={sub.status.name} color={sub.status.color} /> : "—"}</div>
                      <div>
                        <AssigneeAvatars assignees={sub.assignees} />
                      </div>
                      <div>
                        <PriorityBadge priority={sub.priority} />
                      </div>
                      <div className="text-muted-foreground">{formatDate(sub.dueDate) ?? "—"}</div>
                    </div>
                  ))
                : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}
