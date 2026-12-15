"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

export function GoalEditor({
  orgId,
  goalId,
  initialTitle,
  initialDescription,
  initialTarget,
  initialCurrent,
  initialUnit,
  initialDue,
  canEdit,
  canArchive,
}: {
  orgId: string;
  goalId: string;
  initialTitle: string;
  initialDescription: string;
  initialTarget: number;
  initialCurrent: number;
  initialUnit: string;
  initialDue: string;
  canEdit: boolean;
  canArchive: boolean;
}) {
  const router = useRouter();
  const [title, setTitle] = useState(initialTitle);
  const [description, setDescription] = useState(initialDescription);
  const [target, setTarget] = useState(String(initialTarget));
  const [current, setCurrent] = useState(String(initialCurrent));
  const [unit, setUnit] = useState(initialUnit);
  const [due, setDue] = useState(initialDue);
  const saved = useRef({
    title: initialTitle,
    description: initialDescription,
    target: initialTarget,
    current: initialCurrent,
    unit: initialUnit,
    due: initialDue,
  });

  async function save(patch: Record<string, string | number | null>) {
    const res = await fetch(`/api/goals/${goalId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orgId, ...patch }),
    });
    if (!res.ok) {
      toast.error("Could not save the goal");
      return false;
    }
    router.refresh();
    return true;
  }

  const percent = (() => {
    const nextTarget = Number(target);
    const nextCurrent = Number(current);
    if (!Number.isFinite(nextTarget) || nextTarget <= 0 || !Number.isFinite(nextCurrent)) return 0;
    return Math.min(100, Math.round((nextCurrent / nextTarget) * 100));
  })();

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-4 p-4 md:p-6">
      <div className="flex items-center justify-between gap-3">
        <Link href={`/app/${orgId}/goals`} className="text-sm text-muted-foreground hover:underline">
          All goals
        </Link>
        {canArchive ? (
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              void (async () => {
                const res = await fetch(`/api/goals/${goalId}`, {
                  method: "PATCH",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ orgId, archived: true }),
                });
                if (!res.ok) {
                  toast.error("Could not archive the goal");
                  return;
                }
                router.push(`/app/${orgId}/goals`);
                router.refresh();
              })();
            }}
          >
            Archive
          </Button>
        ) : null}
      </div>
      <Input
        value={title}
        onChange={(event) => setTitle(event.target.value)}
        onBlur={() => {
          const next = title.trim();
          if (!canEdit || !next || next === saved.current.title) return;
          saved.current.title = next;
          void save({ title: next });
        }}
        readOnly={!canEdit}
        aria-label="Goal title"
        className="h-12 border-none px-0 text-2xl font-semibold shadow-none focus-visible:ring-0"
      />
      <div>
        <div className="mb-1 flex justify-between text-sm text-muted-foreground">
          <span>
            {current || 0} / {target || 0}
            {unit ? ` ${unit}` : ""}
          </span>
          <span>{percent}%</span>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-muted">
          <div className="h-full rounded-full bg-primary" style={{ width: `${percent}%` }} />
        </div>
      </div>
      <div className="grid gap-2 sm:grid-cols-4">
        <Input
          type="number"
          min={0}
          value={current}
          onChange={(event) => setCurrent(event.target.value)}
          onBlur={() => {
            const next = Number(current);
            if (!canEdit || !Number.isInteger(next) || next < 0 || next === saved.current.current) return;
            saved.current.current = next;
            void save({ current: next });
          }}
          readOnly={!canEdit}
          aria-label="Current progress"
        />
        <Input
          type="number"
          min={1}
          value={target}
          onChange={(event) => setTarget(event.target.value)}
          onBlur={() => {
            const next = Number(target);
            if (!canEdit || !Number.isInteger(next) || next < 1 || next === saved.current.target) return;
            saved.current.target = next;
            void save({ target: next });
          }}
          readOnly={!canEdit}
          aria-label="Target"
        />
        <Input
          value={unit}
          onChange={(event) => setUnit(event.target.value)}
          onBlur={() => {
            const next = unit.trim();
            if (!canEdit || next === saved.current.unit) return;
            saved.current.unit = next;
            void save({ unit: next });
          }}
          readOnly={!canEdit}
          placeholder="Unit"
          aria-label="Unit"
        />
        <Input
          type="date"
          value={due}
          onChange={(event) => {
            const next = event.target.value;
            setDue(next);
            if (!canEdit || next === saved.current.due) return;
            saved.current.due = next;
            void save({ dueDate: next || null });
          }}
          readOnly={!canEdit}
          aria-label="Due date"
        />
      </div>
      <Textarea
        value={description}
        onChange={(event) => setDescription(event.target.value)}
        onBlur={() => {
          if (!canEdit || description === saved.current.description) return;
          saved.current.description = description;
          void save({ description });
        }}
        readOnly={!canEdit}
        placeholder="What does done look like?"
        aria-label="Goal description"
        className="min-h-40"
      />
    </div>
  );
}
