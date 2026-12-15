"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { calendarDate, cn } from "@/lib/utils";

export type ScheduleTask = {
  id: string;
  title: string;
  priority: string;
  startDate: string | null;
  dueDate: string | null;
  completedAt: string | null;
  listId: string;
  listName: string;
  statusName: string | null;
  statusColor: string | null;
  assigneeIds: string[];
};

const DAY = 36;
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

function dateInputValue(date: Date) {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

function toDateOnlyIso(value: string | null) {
  if (!value) return null;
  if (value.includes("T")) return value;
  return `${value}T00:00:00.000Z`;
}

function taskSpan(task: ScheduleTask) {
  const start = calendarDate(task.startDate);
  const due = calendarDate(task.dueDate);
  if (start && due && start.getTime() > due.getTime()) return { start: due, end: start };
  const point = start ?? due;
  const end = due ?? start;
  return { start: point, end };
}

export function ScheduleBoard({
  orgId,
  userId,
  canEdit,
  tasks,
}: {
  orgId: string;
  userId: string;
  canEdit: boolean;
  tasks: ScheduleTask[];
}) {
  const router = useRouter();
  const today = startOfDay(new Date());
  const [mode, setMode] = useState<"timeline" | "gantt">("timeline");
  const [anchor, setAnchor] = useState(today);
  const [mineOnly, setMineOnly] = useState(false);
  const [hideDone, setHideDone] = useState(false);
  const [schedule, setSchedule] = useState<Record<string, { startDate: string | null; dueDate: string | null }>>({});
  const [dropKey, setDropKey] = useState<string | null>(null);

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

  const scheduled = useMemo(
    () => tasks.map((task) => (schedule[task.id] ? { ...task, ...schedule[task.id] } : task)),
    [tasks, schedule]
  );

  const days = useMemo(() => {
    const start = startOfWeek(anchor);
    return Array.from({ length: 28 }, (_, index) => addDays(start, index));
  }, [anchor]);

  const viewStart = days[0];
  const viewEnd = days[days.length - 1];

  const filtered = scheduled.filter((task) => {
    if (mineOnly && !task.assigneeIds.includes(userId)) return false;
    if (hideDone && task.completedAt) return false;
    return true;
  });
  const dated = filtered.filter((task) => task.startDate || task.dueDate);
  const undatedTasks = filtered.filter((task) => !task.startDate && !task.dueDate);

  const visible = dated.filter((task) => {
    const span = taskSpan(task);
    if (!span.start || !span.end) return false;
    return span.end.getTime() >= viewStart.getTime() && span.start.getTime() <= viewEnd.getTime();
  });
  const outsideTasks = dated.filter((task) => !visible.includes(task));

  const groups = useMemo(() => {
    const map = new Map<string, { listId: string; listName: string; tasks: ScheduleTask[] }>();
    for (const task of visible) {
      const group = map.get(task.listId) ?? { listId: task.listId, listName: task.listName, tasks: [] };
      group.tasks.push(task);
      map.set(task.listId, group);
    }
    return [...map.values()].sort((a, b) => a.listName.localeCompare(b.listName));
  }, [visible]);

  const heading = `${viewStart.toLocaleDateString(undefined, { month: "short", day: "numeric" })} – ${viewEnd.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}`;

  async function saveDates(task: ScheduleTask, patch: { startDate?: string; dueDate?: string }) {
    const nextStart = patch.startDate !== undefined ? toDateOnlyIso(patch.startDate) : task.startDate;
    const nextDue = patch.dueDate !== undefined ? toDateOnlyIso(patch.dueDate) : task.dueDate;
    if (nextStart === task.startDate && nextDue === task.dueDate) return;
    setSchedule((current) => ({ ...current, [task.id]: { startDate: nextStart, dueDate: nextDue } }));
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

  function onDrop(event: React.DragEvent, day: Date) {
    event.preventDefault();
    setDropKey(null);
    if (!canEdit) return;
    let payload: { id?: string } = {};
    try {
      payload = JSON.parse(event.dataTransfer.getData("text/plain")) as { id?: string };
    } catch {
      return;
    }
    const task = scheduled.find((item) => item.id === payload.id);
    if (!task) return;
    const span = taskSpan(task);
    const origin = span.start;
    if (!origin) {
      void saveDates(task, { dueDate: dateInputValue(day) });
      return;
    }
    const delta = Math.round((startOfDay(day).getTime() - origin.getTime()) / 86400000);
    if (delta === 0) return;
    const start = calendarDate(task.startDate);
    const due = calendarDate(task.dueDate);
    const patch: { startDate?: string; dueDate?: string } = {};
    if (start) patch.startDate = dateInputValue(addDays(start, delta));
    if (due) patch.dueDate = dateInputValue(addDays(due, delta));
    if (!start && !due) return;
    void saveDates(task, patch);
  }

  function barStyle(task: ScheduleTask, lane: number) {
    const span = taskSpan(task);
    if (!span.start || !span.end) return null;
    const clippedStart = span.start.getTime() < viewStart.getTime() ? viewStart : span.start;
    const clippedEnd = span.end.getTime() > viewEnd.getTime() ? viewEnd : span.end;
    const startIndex = Math.round((clippedStart.getTime() - viewStart.getTime()) / 86400000);
    const length = Math.round((clippedEnd.getTime() - clippedStart.getTime()) / 86400000) + 1;
    return {
      left: startIndex * DAY + 2,
      width: Math.max(length * DAY - 4, 18),
      top: lane * 28 + 4,
    };
  }

  function lanesFor(listTasks: ScheduleTask[]) {
    const sorted = [...listTasks].sort((a, b) => {
      const aStart = taskSpan(a).start?.getTime() ?? 0;
      const bStart = taskSpan(b).start?.getTime() ?? 0;
      return aStart - bStart || a.title.localeCompare(b.title);
    });
    const laneEnds: number[] = [];
    const placed: { task: ScheduleTask; lane: number }[] = [];
    for (const task of sorted) {
      const span = taskSpan(task);
      const start = span.start?.getTime() ?? 0;
      const end = span.end?.getTime() ?? start;
      let lane = laneEnds.findIndex((laneEnd) => laneEnd < start);
      if (lane === -1) {
        lane = laneEnds.length;
        laneEnds.push(end);
      } else {
        laneEnds[lane] = end;
      }
      placed.push({ task, lane });
    }
    return { placed, laneCount: Math.max(laneEnds.length, 1) };
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-card px-4 py-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">{mode === "gantt" ? "Gantt" : "Timeline"}</h1>
          <p className="text-sm text-muted-foreground">{heading}</p>
          <p className="text-xs text-muted-foreground">
            {outsideTasks.length ? `${outsideTasks.length} dated tasks sit outside this range. ` : ""}
            {undatedTasks.length ? `${undatedTasks.length} tasks have no date. ` : "Every dated task in range is shown. "}
            {canEdit ? "Drag a bar so its start lands on that day, or drag an undated task onto a day." : ""}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" variant={mineOnly ? "secondary" : "outline"} onClick={() => setMineOnly((value) => !value)}>
            {mineOnly ? "Assigned to me" : "All tasks"}
          </Button>
          <Button size="sm" variant={hideDone ? "secondary" : "outline"} onClick={() => setHideDone((value) => !value)}>
            {hideDone ? "Done hidden" : "Hide done"}
          </Button>
          <div className="flex rounded-md border border-border p-0.5">
            <Button size="sm" variant={mode === "timeline" ? "secondary" : "ghost"} onClick={() => setMode("timeline")}>
              Timeline
            </Button>
            <Button size="sm" variant={mode === "gantt" ? "secondary" : "ghost"} onClick={() => setMode("gantt")}>
              Gantt
            </Button>
          </div>
          <Button size="icon" variant="outline" aria-label="Previous" onClick={() => setAnchor(addDays(anchor, -7))}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button size="sm" variant="outline" onClick={() => setAnchor(today)}>
            Today
          </Button>
          <Button size="icon" variant="outline" aria-label="Next" onClick={() => setAnchor(addDays(anchor, 7))}>
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-auto">
        <div style={{ minWidth: 220 + days.length * DAY }}>
          <div className="sticky top-0 z-10 flex border-b border-border bg-muted/80 backdrop-blur">
            <div className="sticky left-0 w-[220px] shrink-0 border-r border-border bg-muted/90 px-3 py-2 text-xs font-semibold uppercase text-muted-foreground">
              {mode === "gantt" ? "Task" : "List"}
            </div>
            <div className="flex">
              {days.map((day) => {
                const key = dateInputValue(day);
                const isToday = key === dateInputValue(today);
                return (
                  <div
                    key={key}
                    className={cn(
                      "border-l border-border px-1 py-1 text-center text-[10px] text-muted-foreground",
                      isToday && "bg-primary/15 font-semibold text-foreground"
                    )}
                    style={{ width: DAY }}
                  >
                    <div>{day.toLocaleDateString(undefined, { weekday: "narrow" })}</div>
                    <div>{day.getDate()}</div>
                  </div>
                );
              })}
            </div>
          </div>

          {!groups.length ? (
            <p className="p-6 text-sm text-muted-foreground">No dated tasks in this range.</p>
          ) : null}

          {groups.map((group) => {
            const { placed, laneCount } = lanesFor(group.tasks);
            if (mode === "timeline") {
              return (
                <div key={group.listId} className="flex border-b border-border">
                  <div className="sticky left-0 z-[1] flex w-[220px] shrink-0 items-start border-r border-border bg-card px-3 py-2">
                    <Link href={`/app/${orgId}/lists/${group.listId}`} className="truncate text-sm font-medium hover:underline">
                      {group.listName}
                    </Link>
                  </div>
                  <DayGrid
                    days={days}
                    today={today}
                    height={laneCount * 28 + 8}
                    dropKey={dropKey}
                    setDropKey={setDropKey}
                    canEdit={canEdit}
                    onDrop={onDrop}
                  >
                    {placed.map(({ task, lane }) => {
                      const style = barStyle(task, lane);
                      if (!style) return null;
                      return (
                        <TaskBar
                          key={task.id}
                          orgId={orgId}
                          task={task}
                          canEdit={canEdit}
                          style={style}
                        />
                      );
                    })}
                  </DayGrid>
                </div>
              );
            }

            return (
              <div key={group.listId}>
                <div className="sticky left-0 border-b border-border bg-muted/40 px-3 py-1.5 text-xs font-semibold uppercase text-muted-foreground">
                  {group.listName}
                </div>
                {placed.map(({ task }) => {
                  const style = barStyle(task, 0);
                  return (
                    <div key={task.id} className="flex border-b border-border">
                      <div className="sticky left-0 z-[1] flex w-[220px] shrink-0 items-center border-r border-border bg-card px-3">
                        <Link href={`/app/${orgId}/tasks/${task.id}`} className="truncate text-sm hover:underline">
                          {task.title}
                        </Link>
                      </div>
                      <DayGrid
                        days={days}
                        today={today}
                        height={36}
                        dropKey={dropKey}
                        setDropKey={setDropKey}
                        canEdit={canEdit}
                        onDrop={onDrop}
                      >
                        {style ? <TaskBar orgId={orgId} task={task} canEdit={canEdit} style={style} /> : null}
                      </DayGrid>
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>

      {outsideTasks.length || undatedTasks.length ? (
        <div className="grid max-h-48 shrink-0 gap-4 overflow-auto border-t border-border bg-card p-3 md:grid-cols-2">
          {outsideTasks.length ? (
            <div>
              <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Outside this range</h2>
              <div className="space-y-1">
                {outsideTasks.map((task) => (
                  <button
                    key={task.id}
                    type="button"
                    className="block max-w-full truncate text-left text-sm hover:underline"
                    onClick={() => {
                      const span = taskSpan(task);
                      if (span.start) setAnchor(span.start);
                    }}
                  >
                    {task.title}
                  </button>
                ))}
              </div>
            </div>
          ) : null}
          {undatedTasks.length ? (
            <div>
              <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">No date</h2>
              <div className="space-y-1">
                {undatedTasks.map((task) => (
                  <Link
                    key={task.id}
                    href={`/app/${orgId}/tasks/${task.id}`}
                    draggable={canEdit}
                    onDragStart={(event) => {
                      event.dataTransfer.setData("text/plain", JSON.stringify({ id: task.id }));
                      event.dataTransfer.effectAllowed = "move";
                    }}
                    className={cn("block truncate text-sm hover:underline", canEdit && "cursor-grab")}
                  >
                    {task.title}
                  </Link>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function DayGrid({
  days,
  today,
  height,
  dropKey,
  setDropKey,
  canEdit,
  onDrop,
  children,
}: {
  days: Date[];
  today: Date;
  height: number;
  dropKey: string | null;
  setDropKey: React.Dispatch<React.SetStateAction<string | null>>;
  canEdit: boolean;
  onDrop: (event: React.DragEvent, day: Date) => void;
  children: React.ReactNode;
}) {
  return (
    <div className="relative" style={{ width: days.length * DAY, height }}>
      <div className="absolute inset-0 flex">
        {days.map((day) => {
          const key = dateInputValue(day);
          const isToday = key === dateInputValue(today);
          return (
            <div
              key={key}
              className={cn("h-full border-l border-border/70", isToday && "bg-primary/10", dropKey === key && "bg-primary/20")}
              style={{ width: DAY }}
              onDragOver={(event) => {
                if (!canEdit) return;
                event.preventDefault();
                setDropKey(key);
              }}
              onDragLeave={() => setDropKey((current) => (current === key ? null : current))}
              onDrop={(event) => onDrop(event, day)}
            />
          );
        })}
      </div>
      {children}
    </div>
  );
}

function TaskBar({
  orgId,
  task,
  canEdit,
  style,
}: {
  orgId: string;
  task: ScheduleTask;
  canEdit: boolean;
  style: { left: number; width: number; top: number };
}) {
  return (
    <Link
      href={`/app/${orgId}/tasks/${task.id}`}
      draggable={canEdit}
      onDragStart={(event) => {
        event.dataTransfer.setData("text/plain", JSON.stringify({ id: task.id }));
        event.dataTransfer.effectAllowed = "move";
      }}
      title={task.title}
      className={cn(
        "absolute flex items-center overflow-hidden rounded px-1 text-[11px] text-white",
        PRIORITY_BAR[task.priority] ?? PRIORITY_BAR.NORMAL,
        task.completedAt && "opacity-50 line-through",
        canEdit && "cursor-grab"
      )}
      style={{ left: style.left, width: style.width, top: style.top, height: 22 }}
    >
      <span className="truncate">{task.title}</span>
    </Link>
  );
}
