"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

function mondayParam(workDate: string) {
  const [year, month, day] = workDate.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  date.setDate(date.getDate() - ((date.getDay() + 6) % 7));
  const monthText = String(date.getMonth() + 1).padStart(2, "0");
  const dayText = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${monthText}-${dayText}`;
}

export function TimeEntryForm({
  orgId,
  tasks,
  defaultDate,
  scope,
}: {
  orgId: string;
  tasks: { id: string; title: string }[];
  defaultDate: string;
  scope?: "all";
}) {
  const router = useRouter();
  const [workDate, setWorkDate] = useState(defaultDate);
  const [hours, setHours] = useState("1");
  const [note, setNote] = useState("");
  const [taskId, setTaskId] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit() {
    const amount = Number(hours);
    if (!workDate || !Number.isFinite(amount) || amount <= 0 || amount > 24) {
      toast.error("Enter hours from 0.25 to 24");
      return;
    }
    const minutes = Math.round(amount * 60);
    if (minutes < 1 || minutes > 1440) {
      toast.error("Enter hours from 0.25 to 24");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/time-entries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orgId,
          workDate,
          minutes,
          note: note.trim(),
          ...(taskId ? { taskId } : {}),
        }),
      });
      if (!res.ok) throw new Error("Failed");
      setNote("");
      setHours("1");
      setTaskId("");
      const scopeQuery = scope === "all" ? "&scope=all" : "";
      router.push(`/app/${orgId}/timesheets?week=${mondayParam(workDate)}${scopeQuery}`);
      router.refresh();
    } catch {
      toast.error("Could not log that time");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form
      className="grid gap-2 sm:grid-cols-[10rem_6rem_1fr_auto]"
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      <Input type="date" value={workDate} onChange={(event) => setWorkDate(event.target.value)} aria-label="Work date" required />
      <Input
        type="number"
        min={0.25}
        max={24}
        step={0.25}
        value={hours}
        onChange={(event) => setHours(event.target.value)}
        aria-label="Hours"
      />
      <Input value={note} onChange={(event) => setNote(event.target.value)} placeholder="Note" aria-label="Note" />
      <Button type="submit" disabled={loading}>
        {loading ? "Saving…" : "Log time"}
      </Button>
      <select
        value={taskId}
        onChange={(event) => setTaskId(event.target.value)}
        aria-label="Task"
        className="h-9 rounded-md border border-input bg-card px-3 text-sm sm:col-span-4"
      >
        <option value="">No task</option>
        {tasks.map((task) => (
          <option key={task.id} value={task.id}>
            {task.title}
          </option>
        ))}
      </select>
    </form>
  );
}
