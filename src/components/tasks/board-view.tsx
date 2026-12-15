"use client";

import { useMemo, useState } from "react";
import {
  DndContext,
  DragEndEvent,
  PointerSensor,
  useDroppable,
  useSensor,
  useSensors,
  DragOverlay,
  useDraggable,
} from "@dnd-kit/core";
import { cn, formatDate, isOverdue } from "@/lib/utils";
import { AssigneeAvatars } from "@/components/tasks/assignee-avatars";
import { PriorityBadge } from "@/components/tasks/priority-badge";
import type { TaskRecord, TaskStatus } from "@/components/tasks/task-types";

function BoardCard({
  task,
  onOpen,
  dragging,
}: {
  task: TaskRecord;
  onOpen: (id: string) => void;
  dragging?: boolean;
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: task.id,
    data: { task },
  });
  const style = transform
    ? { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)` }
    : undefined;

  return (
    <button
      ref={setNodeRef}
      style={style}
      {...listeners}
      {...attributes}
      type="button"
      onClick={() => onOpen(task.id)}
      className={cn(
        "w-full rounded-md border border-border bg-card p-3 text-left shadow-sm transition hover:border-primary/40",
        (isDragging || dragging) && "opacity-50"
      )}
    >
      <div className="mb-2 text-sm font-medium">{task.title}</div>
      <div className="mb-2 flex items-center justify-between gap-2">
        <PriorityBadge priority={task.priority} />
        <span className={cn("text-xs", isOverdue(task.dueDate, !!task.completedAt) ? "text-destructive" : "text-muted-foreground")}>
          {formatDate(task.dueDate) ?? ""}
        </span>
      </div>
      <AssigneeAvatars assignees={task.assignees} />
    </button>
  );
}

function Column({
  status,
  tasks,
  onOpen,
}: {
  status: TaskStatus;
  tasks: TaskRecord[];
  onOpen: (id: string) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: status.id });
  return (
    <div className="flex w-72 shrink-0 flex-col rounded-lg bg-muted/40">
      <div className="flex items-center justify-between px-3 py-2">
        <div className="flex items-center gap-2 text-sm font-semibold">
          <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: status.color }} />
          {status.name}
        </div>
        <span className="rounded-full bg-card px-2 text-xs text-muted-foreground">{tasks.length}</span>
      </div>
      <div
        ref={setNodeRef}
        className={cn("flex min-h-[180px] flex-1 flex-col gap-2 px-2 pb-3", isOver && "bg-primary/5")}
      >
        {tasks.map((task) => (
          <BoardCard key={task.id} task={task} onOpen={onOpen} />
        ))}
      </div>
    </div>
  );
}

export function BoardView({
  tasks,
  statuses,
  onOpenTask,
  onStatusChange,
}: {
  tasks: TaskRecord[];
  statuses: TaskStatus[];
  onOpenTask: (id: string) => void;
  onStatusChange: (taskId: string, statusId: string) => void;
}) {
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));
  const [activeId, setActiveId] = useState<string | null>(null);
  const roots = useMemo(() => tasks.filter((t) => !t.parentId), [tasks]);
  const activeTask = roots.find((t) => t.id === activeId) ?? null;

  function onDragEnd(event: DragEndEvent) {
    setActiveId(null);
    const taskId = String(event.active.id);
    const statusId = event.over ? String(event.over.id) : null;
    if (!statusId) return;
    const task = roots.find((t) => t.id === taskId);
    if (!task || task.statusId === statusId) return;
    onStatusChange(taskId, statusId);
  }

  return (
    <DndContext
      sensors={sensors}
      onDragStart={(e) => setActiveId(String(e.active.id))}
      onDragEnd={onDragEnd}
      onDragCancel={() => setActiveId(null)}
    >
      <div className="flex gap-3 overflow-x-auto pb-2">
        {statuses.map((status) => (
          <Column
            key={status.id}
            status={status}
            tasks={roots.filter((t) => t.statusId === status.id)}
            onOpen={onOpenTask}
          />
        ))}
      </div>
      <DragOverlay>
        {activeTask ? <BoardCard task={activeTask} onOpen={() => undefined} dragging /> : null}
      </DragOverlay>
    </DndContext>
  );
}
