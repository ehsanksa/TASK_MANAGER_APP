"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { QuickCreateDialog } from "@/components/tasks/quick-create-dialog";
import { calendarDate, cn } from "@/lib/utils";
import type { HierarchyWorkspace } from "@/types/hierarchy";

export type CalendarTask = {
  id: string;
  title: string;
  priority: string;
  startDate: string | null;
  dueDate: string | null;
  completedAt: string | null;
  listName: string;
  statusName: string | null;
  statusColor: string | null;
  assigneeIds: string[];
};

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const PRIORITY_BAR: Record<string, string> = {
  URGENT: "bg-destructive",
  HIGH: "bg-warning",
  NORMAL: "bg-primary",
  LOW: "bg-muted-foreground/50",
};

function startOfDay(date: Date) {
  const next = new Date(date);
  next.setHours(0, 0, 0, 0);
  return next;
}

function addDays(date: Date, days: number) {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

function startOfWeek(date: Date) {
  const next = startOfDay(date);
  const mondayIndex = (next.getDay() + 6) % 7;
  return addDays(next, -mondayIndex);
}

function sameDay(a: Date, b: Date) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

function dateInputValue(date: Date) {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

function parseDateInput(value: string) {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, (month || 1) - 1, day || 1);
}

function toDateOnlyIso(value: string | null) {
  if (!value) return null;
  if (value.includes("T")) return value;
  return `${value}T00:00:00.000Z`;
}

function inputValueFromTask(value: string | null) {
  const day = calendarDate(value);
  return day ? dateInputValue(day) : "";
}

function taskRange(task: CalendarTask) {
  const start = calendarDate(task.startDate);
  const due = calendarDate(task.dueDate);
  if (start && due && start.getTime() > due.getTime()) return { start: due, due: start };
  return { start, due };
}

function occursOn(task: CalendarTask, day: Date) {
  const { start, due } = taskRange(task);
  const target = startOfDay(day).getTime();
  if (start && due) return target >= start.getTime() && target <= due.getTime();
  const point = due ?? start;
  return point ? point.getTime() === target : false;
}

function showsTitle(task: CalendarTask, day: Date, view: "month" | "week") {
  if (view === "week") return true;
  const { start, due } = taskRange(task);
  if (!start || !due || sameDay(start, due)) return true;
  if (sameDay(day, start)) return true;
  return day.getDay() === 1 && day.getTime() > start.getTime() && day.getTime() <= due.getTime();
}

function buildDays(view: "month" | "week", anchor: Date) {
  if (view === "week") {
    const start = startOfWeek(anchor);
    return Array.from({ length: 7 }, (_, index) => addDays(start, index));
  }
  const first = new Date(anchor.getFullYear(), anchor.getMonth(), 1);
  const start = startOfWeek(first);
  return Array.from({ length: 42 }, (_, index) => addDays(start, index));
}

export function CalendarBoard({
  orgId,
  userId,
  canEdit,
  tasks,
  hierarchy,
}: {
  orgId: string;
  userId: string;
  canEdit: boolean;
  tasks: CalendarTask[];
  hierarchy: HierarchyWorkspace[];
}) {
  const router = useRouter();
  const today = startOfDay(new Date());
  const [view, setView] = useState<"month" | "week">("month");
  const [anchor, setAnchor] = useState(today);
  const [selected, setSelected] = useState(today);
  const [mineOnly, setMineOnly] = useState(false);
  const [hideDone, setHideDone] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [dropKey, setDropKey] = useState<string | null>(null);
  const [schedule, setSchedule] = useState<Record<string, { startDate: string | null; dueDate: string | null }>>({});

  useEffect(() => {
    setSchedule((current) => {
      let changed = false;
      const next = { ...current };
      for (const task of tasks) {
        const override = next[task.id];
        if (!override) continue;
        if (override.startDate === task.startDate && override.dueDate === task.dueDate) {
          delete next[task.id];
          changed = true;
        }
      }
      return changed ? next : current;
    });
  }, [tasks]);

  const scheduledTasks = useMemo(
    () => tasks.map((task) => (schedule[task.id] ? { ...task, ...schedule[task.id] } : task)),
    [tasks, schedule]
  );

  const visibleTasks = useMemo(
    () =>
      scheduledTasks.filter((task) => {
        if (mineOnly && !task.assigneeIds.includes(userId)) return false;
        if (hideDone && task.completedAt) return false;
        return true;
      }),
    [scheduledTasks, mineOnly, hideDone, userId]
  );

  const days = useMemo(() => buildDays(view, anchor), [anchor, view]);

  const tasksByDay = useMemo(() => {
    const map = new Map<string, CalendarTask[]>();
    for (const day of days) {
      const key = dateInputValue(day);
      map.set(
        key,
        visibleTasks.filter((task) => occursOn(task, day))
      );
    }
    return map;
  }, [days, visibleTasks]);

  const selectedTasks = tasksByDay.get(dateInputValue(selected)) ?? [];
  const undated = visibleTasks.filter((task) => !task.dueDate && !task.startDate);

  const heading =
    view === "month"
      ? anchor.toLocaleDateString(undefined, { month: "long", year: "numeric" })
      : `${days[0].toLocaleDateString(undefined, { month: "short", day: "numeric" })} – ${days[6].toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}`;

  function move(direction: number) {
    if (view === "week") {
      setAnchor(addDays(anchor, direction * 7));
      setSelected(addDays(selected, direction * 7));
      return;
    }
    const next = new Date(anchor.getFullYear(), anchor.getMonth() + direction, 1);
    const dim = new Date(next.getFullYear(), next.getMonth() + 1, 0).getDate();
    setAnchor(next);
    setSelected(new Date(next.getFullYear(), next.getMonth(), Math.min(selected.getDate(), dim)));
  }

  function changeView(next: "month" | "week") {
    setView(next);
    const nextDays = buildDays(next, anchor);
    if (!nextDays.some((day) => sameDay(day, selected))) {
      setSelected(nextDays.find((day) => sameDay(day, today)) ?? nextDays[0]);
    }
  }

  function openCreate(day: Date) {
    setSelected(day);
    setCreateOpen(true);
  }

  async function saveDates(task: CalendarTask, patch: { startDate?: string | null; dueDate?: string | null }) {
    const nextStart = patch.startDate !== undefined ? toDateOnlyIso(patch.startDate) : task.startDate;
    const nextDue = patch.dueDate !== undefined ? toDateOnlyIso(patch.dueDate) : task.dueDate;
    if (nextStart === task.startDate && nextDue === task.dueDate) return;

    setSchedule((current) => ({
      ...current,
      [task.id]: { startDate: nextStart, dueDate: nextDue },
    }));

    const res = await fetch(`/api/tasks/${task.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orgId, ...patch }),
    });
    if (!res.ok) {
      setSchedule((current) => {
        const restored = { ...current };
        delete restored[task.id];
        return restored;
      });
      toast.error("Could not update the date");
      return;
    }
    router.refresh();
  }

  function onDragStart(event: React.DragEvent, task: CalendarTask, from: Date | null) {
    if (!canEdit) return;
    event.dataTransfer.setData("text/plain", JSON.stringify({ id: task.id, from: from ? dateInputValue(from) : "" }));
    event.dataTransfer.effectAllowed = "move";
  }

  function onDrop(event: React.DragEvent, day: Date) {
    event.preventDefault();
    setDropKey(null);
    if (!canEdit) return;
    let payload: { id?: string; from?: string } = {};
    try {
      payload = JSON.parse(event.dataTransfer.getData("text/plain")) as { id?: string; from?: string };
    } catch {
      return;
    }
    const task = scheduledTasks.find((item) => item.id === payload.id);
    if (!task) return;

    if (!payload.from) {
      void saveDates(task, { dueDate: dateInputValue(day) });
      return;
    }

    const delta = Math.round((startOfDay(day).getTime() - parseDateInput(payload.from).getTime()) / 86400000);
    if (delta === 0) return;
    const start = calendarDate(task.startDate);
    const due = calendarDate(task.dueDate);
    const patch: { startDate?: string; dueDate?: string } = {};
    if (start) patch.startDate = dateInputValue(addDays(start, delta));
    if (due) patch.dueDate = dateInputValue(addDays(due, delta));
    if (!start && !due) patch.dueDate = dateInputValue(day);
    void saveDates(task, patch);
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-card px-4 py-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Calendar</h1>
          <p className="text-sm text-muted-foreground">{heading}</p>
          {canEdit ? (
            <p className="text-xs text-muted-foreground">Drag a task onto a day to reschedule it. A start and due date move together.</p>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-md border border-border p-0.5">
            {(["month", "week"] as const).map((item) => (
              <Button key={item} size="sm" variant={view === item ? "secondary" : "ghost"} onClick={() => changeView(item)}>
                {item === "month" ? "Month" : "Week"}
              </Button>
            ))}
          </div>
          <Button size="sm" variant={mineOnly ? "secondary" : "outline"} onClick={() => setMineOnly((value) => !value)}>
            {mineOnly ? "Assigned to me" : "All tasks"}
          </Button>
          <Button size="sm" variant={hideDone ? "secondary" : "outline"} onClick={() => setHideDone((value) => !value)}>
            {hideDone ? "Done hidden" : "Hide done"}
          </Button>
          <div className="flex items-center gap-1">
            <Button size="icon" variant="outline" onClick={() => move(-1)} aria-label="Previous">
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                setAnchor(today);
                setSelected(today);
              }}
            >
              Today
            </Button>
            <Button size="icon" variant="outline" onClick={() => move(1)} aria-label="Next">
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>

      <div className="grid min-h-0 flex-1 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-h-0 overflow-auto p-3">
          <div className="grid grid-cols-7 gap-px overflow-hidden rounded-lg border border-border bg-border">
            {WEEKDAYS.map((label) => (
              <div key={label} className="bg-muted/50 px-2 py-1.5 text-center text-[11px] font-semibold uppercase text-muted-foreground">
                {label}
              </div>
            ))}
            {days.map((day) => {
              const key = dateInputValue(day);
              const items = tasksByDay.get(key) ?? [];
              const titled = items.filter((task) => showsTitle(task, day, view));
              const continuations = items.filter((task) => !showsTitle(task, day, view));
              const inMonth = day.getMonth() === anchor.getMonth();
              const isSelected = sameDay(day, selected);
              const isToday = sameDay(day, today);
              const limit = view === "week" ? 8 : 3;
              const visibleTitled = titled.slice(0, limit);
              return (
                <div
                  key={key}
                  className={cn(
                    "flex min-h-[108px] flex-col bg-card p-1.5",
                    view === "week" && "min-h-[420px]",
                    view === "month" && !inMonth && "bg-muted/30 text-muted-foreground",
                    isSelected && "ring-2 ring-inset ring-primary",
                    dropKey === key && "bg-primary/10"
                  )}
                  onDragOver={(event) => {
                    if (!canEdit) return;
                    event.preventDefault();
                    setDropKey(key);
                  }}
                  onDragLeave={() => setDropKey((current) => (current === key ? null : current))}
                  onDrop={(event) => onDrop(event, day)}
                >
                  <div className="mb-1 flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => setSelected(day)}
                      className={cn(
                        "flex h-6 w-6 items-center justify-center rounded-full text-xs font-medium",
                        isToday && "bg-primary text-primary-foreground"
                      )}
                    >
                      {day.getDate()}
                    </button>
                    {canEdit ? (
                      <button
                        type="button"
                        className="rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                        aria-label={`Add task on ${day.toLocaleDateString()}`}
                        onClick={() => openCreate(day)}
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    ) : null}
                  </div>
                  {continuations.length ? (
                    <div className="mb-1 space-y-0.5">
                      {continuations.map((task) => (
                        <Link
                          key={task.id}
                          href={`/app/${orgId}/tasks/${task.id}`}
                          draggable={canEdit}
                          onDragStart={(event) => onDragStart(event, task, day)}
                          aria-label={task.title}
                          title={task.title}
                          className={cn(
                            "block h-1.5 rounded-full",
                            PRIORITY_BAR[task.priority] ?? PRIORITY_BAR.NORMAL,
                            task.completedAt && "opacity-40"
                          )}
                        />
                      ))}
                    </div>
                  ) : null}
                  <div className="space-y-1">
                    {visibleTitled.map((task) => (
                      <Link
                        key={task.id}
                        href={`/app/${orgId}/tasks/${task.id}`}
                        draggable={canEdit}
                        onDragStart={(event) => onDragStart(event, task, day)}
                        title={task.title}
                        className={cn(
                          "flex items-center gap-1 rounded px-1 py-0.5 text-xs hover:bg-muted",
                          canEdit && "cursor-grab",
                          task.completedAt && "text-muted-foreground line-through"
                        )}
                      >
                        <span className={cn("h-2 w-2 shrink-0 rounded-full", PRIORITY_BAR[task.priority] ?? PRIORITY_BAR.NORMAL)} />
                        <span className="truncate">{task.title}</span>
                      </Link>
                    ))}
                    {titled.length > limit ? (
                      <button type="button" className="px-1 text-[11px] text-muted-foreground hover:text-foreground" onClick={() => setSelected(day)}>
                        +{titled.length - limit} more
                      </button>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <aside className="min-h-0 overflow-auto border-t border-border bg-card p-4 lg:border-l lg:border-t-0">
          <div className="mb-3 flex items-start justify-between gap-2">
            <div>
              <h2 className="font-semibold">
                {selected.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })}
              </h2>
              <p className="text-xs text-muted-foreground">
                {selectedTasks.length === 1 ? "1 task" : `${selectedTasks.length} tasks`}
              </p>
            </div>
            {canEdit ? (
              <Button size="sm" onClick={() => setCreateOpen(true)}>
                <Plus className="h-4 w-4" /> Task
              </Button>
            ) : null}
          </div>
          <div className="space-y-2">
            {selectedTasks.map((task) => (
              <div key={task.id} className="rounded-md border border-border px-3 py-2">
                <Link
                  href={`/app/${orgId}/tasks/${task.id}`}
                  draggable={canEdit}
                  onDragStart={(event) => onDragStart(event, task, selected)}
                  className={cn("block hover:underline", canEdit && "cursor-grab")}
                >
                  <div className={cn("text-sm font-medium", task.completedAt && "text-muted-foreground line-through")}>
                    {task.title}
                  </div>
                  <div className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
                    <span className="h-2 w-2 rounded-full" style={{ backgroundColor: task.statusColor ?? "#64748B" }} />
                    <span>{task.statusName ?? "No status"}</span>
                    <span>·</span>
                    <span className="truncate">{task.listName}</span>
                  </div>
                </Link>
                {canEdit ? (
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    <label className="space-y-1 text-[11px] text-muted-foreground">
                      Start
                      <Input
                        type="date"
                        value={inputValueFromTask(task.startDate)}
                        aria-label={`Start date for ${task.title}`}
                        onChange={(event) => void saveDates(task, { startDate: event.target.value || null })}
                      />
                    </label>
                    <label className="space-y-1 text-[11px] text-muted-foreground">
                      Due
                      <Input
                        type="date"
                        value={inputValueFromTask(task.dueDate)}
                        aria-label={`Due date for ${task.title}`}
                        onChange={(event) => void saveDates(task, { dueDate: event.target.value || null })}
                      />
                    </label>
                  </div>
                ) : null}
              </div>
            ))}
            {!selectedTasks.length ? (
              <p className="text-sm text-muted-foreground">Nothing scheduled. Add a task for this day.</p>
            ) : null}
          </div>
          {undated.length ? (
            <div className="mt-6">
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                No date · {undated.length}
              </h3>
              <div className="max-h-64 space-y-1 overflow-auto">
                {undated.map((task) => (
                  <Link
                    key={task.id}
                    href={`/app/${orgId}/tasks/${task.id}`}
                    draggable={canEdit}
                    onDragStart={(event) => onDragStart(event, task, null)}
                    className={cn("block truncate text-sm hover:underline", canEdit && "cursor-grab")}
                  >
                    {task.title}
                  </Link>
                ))}
              </div>
            </div>
          ) : null}
        </aside>
      </div>

      {canEdit ? (
        <QuickCreateDialog
          orgId={orgId}
          hierarchy={hierarchy}
          open={createOpen}
          onOpenChange={setCreateOpen}
          defaultDueDate={dateInputValue(selected)}
          afterCreate="stay"
        />
      ) : null}
    </div>
  );
}
