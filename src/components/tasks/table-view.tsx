"use client";

import { formatDate, isOverdue } from "@/lib/utils";
import { Checkbox } from "@/components/ui/checkbox";
import { AssigneeAvatars } from "@/components/tasks/assignee-avatars";
import { PriorityBadge } from "@/components/tasks/priority-badge";
import { StatusPill } from "@/components/tasks/status-pill";
import type { TaskRecord } from "@/components/tasks/task-types";

export function TableView({
  tasks,
  selectedIds,
  onToggleSelect,
  onOpenTask,
}: {
  tasks: TaskRecord[];
  selectedIds: string[];
  onToggleSelect: (id: string) => void;
  onOpenTask: (id: string) => void;
}) {
  const rows = tasks.filter((t) => !t.parentId);

  return (
    <div className="overflow-auto rounded-lg border border-border bg-card">
      <table className="min-w-full text-sm">
        <thead className="sticky top-0 bg-muted/60 text-left text-xs uppercase tracking-wide text-muted-foreground">
          <tr>
            <th className="w-10 px-3 py-2" />
            <th className="px-3 py-2">Task</th>
            <th className="px-3 py-2">Status</th>
            <th className="px-3 py-2">Priority</th>
            <th className="px-3 py-2">Assignees</th>
            <th className="px-3 py-2">Start</th>
            <th className="px-3 py-2">Due</th>
            <th className="px-3 py-2">Progress</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((task) => (
            <tr
              key={task.id}
              className="cursor-pointer border-t border-border hover:bg-muted/40"
              onClick={() => onOpenTask(task.id)}
            >
              <td className="px-3 py-2" onClick={(e) => e.stopPropagation()}>
                <Checkbox checked={selectedIds.includes(task.id)} onCheckedChange={() => onToggleSelect(task.id)} />
              </td>
              <td className="px-3 py-2 font-medium">{task.title}</td>
              <td className="px-3 py-2">
                {task.status ? <StatusPill name={task.status.name} color={task.status.color} /> : "—"}
              </td>
              <td className="px-3 py-2">
                <PriorityBadge priority={task.priority} />
              </td>
              <td className="px-3 py-2">
                <AssigneeAvatars assignees={task.assignees} />
              </td>
              <td className="px-3 py-2 text-muted-foreground">{formatDate(task.startDate) ?? "—"}</td>
              <td className={`px-3 py-2 ${isOverdue(task.dueDate, !!task.completedAt) ? "text-destructive" : "text-muted-foreground"}`}>
                {formatDate(task.dueDate) ?? "—"}
              </td>
              <td className="px-3 py-2">
                <div className="flex items-center gap-2">
                  <div className="h-1.5 w-16 overflow-hidden rounded-full bg-muted">
                    <div className="h-full bg-primary" style={{ width: `${task.progress}%` }} />
                  </div>
                  <span className="text-xs text-muted-foreground">{task.progress}%</span>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
