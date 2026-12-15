"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { dateInputValue } from "@/lib/utils";
import type { TaskRecord, TaskUser } from "@/components/tasks/task-types";

export function TaskProperties({
  task,
  members,
  onPatch,
}: {
  task: TaskRecord;
  members: TaskUser[];
  onPatch: (data: Record<string, unknown>) => void;
}) {
  const statuses = task.list?.statuses ?? [];
  const [hours, setHours] = useState("");
  const [minutes, setMinutes] = useState("");
  const hoursRef = useRef<HTMLInputElement>(null);
  const minutesRef = useRef<HTMLInputElement>(null);

  const synced = useRef(false);

  useEffect(() => {
    synced.current = false;
    if (!task.estimateMin) {
      setHours("");
      setMinutes("");
    } else {
      setHours(String(Math.floor(task.estimateMin / 60)));
      setMinutes(String(task.estimateMin % 60));
    }
    const handle = window.setTimeout(() => {
      synced.current = true;
    }, 0);
    return () => window.clearTimeout(handle);
  }, [task.id, task.estimateMin]);

  useEffect(() => {
    if (!synced.current) return;
    const handle = window.setTimeout(() => {
      commitEstimate(hoursRef.current?.value ?? hours, minutesRef.current?.value ?? minutes);
    }, 400);
    return () => window.clearTimeout(handle);
    // commitEstimate reads the latest field values and the current task estimate.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hours, minutes]);

  function commitEstimate(nextHours: string, nextMinutes: string) {
    if (!nextHours.trim() && !nextMinutes.trim()) {
      if (task.estimateMin) onPatch({ estimateMin: null });
      return;
    }
    const parsedHours = Number(nextHours || 0);
    const parsedMinutes = Number(nextMinutes || 0);
    if (
      !Number.isInteger(parsedHours) ||
      !Number.isInteger(parsedMinutes) ||
      parsedHours < 0 ||
      parsedMinutes < 0 ||
      parsedMinutes > 59
    ) {
      toast.error("Estimate needs whole hours and minutes from 0 to 59");
      return;
    }
    const total = parsedHours * 60 + parsedMinutes;
    if (total !== (task.estimateMin ?? 0)) onPatch({ estimateMin: total || null });
  }

  const selected = new Set(task.assignees.map((assignee) => assignee.user.id));
  const assigneeLabel = task.assignees.length
    ? task.assignees.map((assignee) => assignee.user.name).join(", ")
    : "Select people";

  function toggleAssignee(userId: string, checked: boolean) {
    const next = new Set(selected);
    if (checked) next.add(userId);
    else next.delete(userId);
    onPatch({ assigneeIds: [...next] });
  }

  return (
    <div className="grid grid-cols-2 gap-3">
      <div className="space-y-1.5">
        <Label>Status</Label>
        <Select value={task.statusId ?? undefined} onValueChange={(statusId) => onPatch({ statusId })}>
          <SelectTrigger>
            <SelectValue placeholder="Select status" />
          </SelectTrigger>
          <SelectContent>
            {statuses.map((status) => (
              <SelectItem key={status.id} value={status.id}>
                {status.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-1.5">
        <Label>Priority</Label>
        <Select value={task.priority} onValueChange={(priority) => onPatch({ priority })}>
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="URGENT">Urgent</SelectItem>
            <SelectItem value="HIGH">High</SelectItem>
            <SelectItem value="NORMAL">Normal</SelectItem>
            <SelectItem value="LOW">Low</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`start-${task.id}`}>Start date</Label>
        <Input
          id={`start-${task.id}`}
          type="date"
          value={dateInputValue(task.startDate)}
          onChange={(event) => onPatch({ startDate: event.target.value || null })}
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`due-${task.id}`}>Due date</Label>
        <Input
          id={`due-${task.id}`}
          type="date"
          value={dateInputValue(task.dueDate)}
          onChange={(event) => onPatch({ dueDate: event.target.value || null })}
        />
      </div>
      <div className="space-y-1.5">
        <Label>Assignees</Label>
        <Popover>
          <PopoverTrigger asChild>
            <button
              type="button"
              className="flex h-9 w-full items-center rounded-md border border-input bg-card px-3 text-left text-sm shadow-sm"
            >
              <span className="truncate">{assigneeLabel}</span>
            </button>
          </PopoverTrigger>
          <PopoverContent align="start" className="w-64 p-2">
            <div className="max-h-56 space-y-1 overflow-y-auto">
              {members.length ? (
                members.map((member) => (
                  <label key={member.id} className="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-sm hover:bg-muted">
                    <Checkbox
                      checked={selected.has(member.id)}
                      onCheckedChange={(checked) => toggleAssignee(member.id, checked === true)}
                      aria-label={`Assign ${member.name}`}
                    />
                    <span className="truncate">{member.name}</span>
                  </label>
                ))
              ) : (
                <p className="px-2 py-1 text-sm text-muted-foreground">No people in this organization.</p>
              )}
            </div>
          </PopoverContent>
        </Popover>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`progress-${task.id}`}>Progress</Label>
        <Input
          id={`progress-${task.id}`}
          type="number"
          min={0}
          max={100}
          value={task.progress}
          onChange={(event) => {
            const value = Number(event.target.value);
            if (Number.isInteger(value) && value >= 0 && value <= 100) onPatch({ progress: value });
          }}
        />
      </div>
      <div className="col-span-2 space-y-1.5">
        <Label>Time estimate</Label>
        <div className="grid grid-cols-2 gap-2">
          <Input
            ref={hoursRef}
            type="number"
            min={0}
            inputMode="numeric"
            aria-label="Estimate hours"
            placeholder="Hours"
            value={hours}
            onChange={(event) => setHours(event.target.value)}
            onBlur={() => commitEstimate(hoursRef.current?.value ?? hours, minutesRef.current?.value ?? minutes)}
          />
          <Input
            ref={minutesRef}
            type="number"
            min={0}
            max={59}
            inputMode="numeric"
            aria-label="Estimate minutes"
            placeholder="Minutes"
            value={minutes}
            onChange={(event) => setMinutes(event.target.value)}
            onBlur={() => commitEstimate(hoursRef.current?.value ?? hours, minutesRef.current?.value ?? minutes)}
          />
        </div>
      </div>
    </div>
  );
}
