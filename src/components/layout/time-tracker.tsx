"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Pause, Play, Square, Timer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

type TimerState = {
  taskId: string | null;
  taskTitle: string;
  note: string;
  running: boolean;
  startedAt: number | null;
  accumulatedMs: number;
};

type TaskHit = { id: string; title: string; listName?: string };

const EMPTY: TimerState = {
  taskId: null,
  taskTitle: "",
  note: "",
  running: false,
  startedAt: null,
  accumulatedMs: 0,
};

function storageKey(orgId: string) {
  return `tm-timer:${orgId}`;
}

function readTimer(orgId: string): TimerState {
  try {
    const raw = localStorage.getItem(storageKey(orgId));
    if (!raw) return EMPTY;
    const parsed = JSON.parse(raw) as TimerState;
    if (!parsed || typeof parsed.accumulatedMs !== "number") return EMPTY;
    return { ...EMPTY, ...parsed };
  } catch {
    return EMPTY;
  }
}

function elapsedMs(state: TimerState, now: number) {
  const running = state.running && state.startedAt ? now - state.startedAt : 0;
  return state.accumulatedMs + running;
}

function formatClock(ms: number) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  return [hours, minutes, seconds].map((part) => String(part).padStart(2, "0")).join(":");
}

function todayKey() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

export function TimeTracker({ orgId }: { orgId: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [timer, setTimer] = useState<TimerState>(EMPTY);
  const [now, setNow] = useState(() => Date.now());
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<TaskHit[]>([]);
  const [saving, setSaving] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setTimer(readTimer(orgId));
    setHydrated(true);
  }, [orgId]);

  useEffect(() => {
    if (!hydrated) return;
    localStorage.setItem(storageKey(orgId), JSON.stringify(timer));
  }, [timer, orgId, hydrated]);

  useEffect(() => {
    if (!timer.running) return;
    const handle = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(handle);
  }, [timer.running]);

  useEffect(() => {
    if (!open) return;
    const handle = window.setTimeout(async () => {
      const trimmed = query.trim();
      if (!trimmed) {
        setHits([]);
        return;
      }
      const res = await fetch(`/api/search?orgId=${orgId}&q=${encodeURIComponent(trimmed)}`);
      if (!res.ok) return;
      const data = (await res.json()) as { tasks?: TaskHit[] };
      setHits(data.tasks ?? []);
    }, 180);
    return () => window.clearTimeout(handle);
  }, [query, open, orgId]);

  const clock = useMemo(() => formatClock(elapsedMs(timer, now)), [timer, now]);
  const active = timer.running || timer.accumulatedMs > 0;

  function update(next: TimerState) {
    setNow(Date.now());
    setTimer(next);
  }

  function start() {
    update({ ...timer, running: true, startedAt: Date.now() });
  }

  function pause() {
    update({
      ...timer,
      running: false,
      startedAt: null,
      accumulatedMs: elapsedMs(timer, Date.now()),
    });
  }

  function discard() {
    update(EMPTY);
    setQuery("");
    toast.success("Timer cleared");
  }

  async function stopAndSave() {
    const ms = elapsedMs(timer, Date.now());
    const minutes = Math.round(ms / 60000);
    if (minutes < 1) {
      toast.error("Track at least one minute before saving");
      return;
    }
    setSaving(true);
    const res = await fetch("/api/time-entries", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        orgId,
        workDate: todayKey(),
        minutes,
        note: timer.note.trim(),
        taskId: timer.taskId ?? undefined,
      }),
    });
    setSaving(false);
    if (!res.ok) {
      const data = (await res.json().catch(() => null)) as { error?: string } | null;
      toast.error(data?.error || "Could not save this time entry");
      return;
    }
    update(EMPTY);
    setQuery("");
    setOpen(false);
    toast.success(`Saved ${minutes} minute${minutes === 1 ? "" : "s"}`);
    router.refresh();
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="ghost" size={active ? "sm" : "icon"} aria-label="Time tracker" className={active ? "gap-1.5 font-mono" : ""}>
          <Timer className="h-4 w-4" />
          {active ? <span>{clock}</span> : null}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 space-y-3 p-3">
        <div>
          <div className="text-xs text-muted-foreground">Time tracker</div>
          <div className="font-mono text-2xl font-semibold tracking-tight">{clock}</div>
          <div className="truncate text-xs text-muted-foreground">
            {timer.taskTitle || "No task selected. Time can still be saved."}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {timer.running ? (
            <Button size="sm" variant="outline" onClick={pause}>
              <Pause className="h-3.5 w-3.5" /> Pause
            </Button>
          ) : (
            <Button size="sm" onClick={start}>
              <Play className="h-3.5 w-3.5" /> {timer.accumulatedMs > 0 ? "Resume" : "Start"}
            </Button>
          )}
          <Button size="sm" variant="secondary" onClick={() => void stopAndSave()} disabled={saving || elapsedMs(timer, now) < 1000}>
            <Square className="h-3.5 w-3.5" /> Save
          </Button>
          <Button size="sm" variant="ghost" onClick={discard} disabled={!active}>
            Discard
          </Button>
        </div>
        <Input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search a task to attach"
          aria-label="Search a task to attach"
        />
        {hits.length ? (
          <div className="max-h-36 overflow-y-auto rounded-md border border-border">
            {hits.map((hit) => (
              <button
                key={hit.id}
                type="button"
                className="block w-full truncate px-2 py-1.5 text-left text-sm hover:bg-muted"
                onClick={() => {
                  setTimer((current) => ({ ...current, taskId: hit.id, taskTitle: hit.title }));
                  setQuery("");
                  setHits([]);
                }}
              >
                {hit.title}
                {hit.listName ? <span className="text-muted-foreground"> · {hit.listName}</span> : null}
              </button>
            ))}
          </div>
        ) : null}
        <Input
          value={timer.note}
          onChange={(event) => setTimer((current) => ({ ...current, note: event.target.value }))}
          placeholder="What did you work on?"
          aria-label="Work description"
          maxLength={500}
        />
      </PopoverContent>
    </Popover>
  );
}
