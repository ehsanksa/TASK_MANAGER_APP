"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  clusterByTopic,
  containsObject,
  duplicateIds,
  parseMeta,
  tableRows,
  type BoardKind,
  type BoardObject,
  type BoardTask,
} from "@/lib/whiteboard";
import { formatDate } from "@/lib/utils";

type Summary = { open: number; overdue: number; dueToday: number };

const NAMED: Record<string, string> = {
  amber: "bg-amber-100",
  sky: "bg-sky-100",
  emerald: "bg-emerald-100",
  violet: "bg-violet-100",
  rose: "bg-rose-100",
};

const THEMES = [
  { id: "grid", label: "Grid" },
  { id: "dots", label: "Dots" },
  { id: "plain", label: "Plain" },
  { id: "dark", label: "Dark" },
] as const;

function fromApi(note: {
  id: string;
  kind?: string;
  text: string;
  x: number;
  y: number;
  width?: number;
  height?: number;
  color: string;
  taskId?: string | null;
  meta?: string | Record<string, unknown>;
  task?: {
    id: string;
    title: string;
    priority: string;
    dueDate: string | Date | null;
    status?: { name: string; color: string } | null;
  } | null;
}): BoardObject {
  return {
    id: note.id,
    kind: (note.kind as BoardKind) || "note",
    text: note.text,
    x: note.x,
    y: note.y,
    width: note.width ?? 176,
    height: note.height ?? 120,
    color: note.color,
    taskId: note.taskId ?? null,
    meta: typeof note.meta === "string" ? parseMeta(note.meta) : note.meta ?? {},
    task: note.task
      ? {
          id: note.task.id,
          title: note.task.title,
          priority: note.task.priority,
          dueDate: note.task.dueDate ? new Date(note.task.dueDate).toISOString() : null,
          statusName: note.task.status?.name ?? null,
          statusColor: note.task.status?.color ?? null,
        }
      : null,
  };
}

export function WhiteboardCanvas({
  orgId,
  whiteboardId,
  title,
  initialNotes,
  initialTheme,
  initialDocumentId,
  initialSummary,
  lists,
  members,
  canEdit,
  canArchive,
}: {
  orgId: string;
  whiteboardId: string;
  title: string;
  initialNotes: BoardObject[];
  initialTheme: string;
  initialDocumentId: string | null;
  initialSummary: Summary;
  lists: { id: string; label: string }[];
  members: { id: string; name: string }[];
  canEdit: boolean;
  canArchive: boolean;
}) {
  const router = useRouter();
  const boardRef = useRef<HTMLDivElement>(null);
  const [objects, setObjects] = useState(initialNotes);
  const [theme, setTheme] = useState(initialTheme);
  const [documentId, setDocumentId] = useState(initialDocumentId);
  const [summary, setSummary] = useState(initialSummary);
  const [selected, setSelected] = useState<string[]>([]);
  const [linkFrom, setLinkFrom] = useState<string | null>(null);
  const [presentIndex, setPresentIndex] = useState<number | null>(null);
  const [convertOpen, setConvertOpen] = useState(false);
  const [listId, setListId] = useState(lists[0]?.id ?? "");
  const [assigneeId, setAssigneeId] = useState("none");
  const [taskQuery, setTaskQuery] = useState("");
  const [taskHits, setTaskHits] = useState<{ id: string; title: string }[]>([]);
  const [boardSize, setBoardSize] = useState({ width: 1200, height: 800 });
  const [busy, setBusy] = useState(false);
  const objectsRef = useRef(objects);
  const saveTimers = useRef(new Map<string, number>());
  objectsRef.current = objects;

  useEffect(() => {
    const node = boardRef.current;
    if (!node) return;
    const observer = new ResizeObserver(() => {
      const rect = node.getBoundingClientRect();
      setBoardSize({ width: Math.max(1, rect.width), height: Math.max(1, rect.height) });
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!linkFrom) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setLinkFrom(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [linkFrom]);

  useEffect(() => {
    if (!taskQuery.trim()) {
      setTaskHits([]);
      return;
    }
    const handle = window.setTimeout(async () => {
      const res = await fetch(`/api/search?orgId=${orgId}&q=${encodeURIComponent(taskQuery.trim())}`);
      if (!res.ok) return;
      const data = (await res.json()) as { tasks?: { id: string; title: string }[] };
      setTaskHits(data.tasks ?? []);
    }, 180);
    return () => window.clearTimeout(handle);
  }, [taskQuery, orgId]);

  const duplicates = useMemo(() => duplicateIds(objects), [objects]);
  const frames = objects.filter((object) => object.kind === "frame").sort((a, b) => a.y - b.y || a.x - b.x);
  const hidden = new Set<string>();
  for (const frame of frames) {
    if (frame.meta.collapsed !== true) continue;
    objects.forEach((object) => {
      if (containsObject(frame, object, boardSize.width, boardSize.height)) hidden.add(object.id);
    });
  }

  async function createObject(input: Partial<BoardObject> & { kind: BoardKind }) {
    const res = await fetch(`/api/whiteboards/${whiteboardId}/notes`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        orgId,
        kind: input.kind,
        text: input.text ?? "",
        x: input.x,
        y: input.y,
        width: input.width,
        height: input.height,
        color: input.color,
        taskId: input.taskId,
        meta: input.meta ?? {},
      }),
    });
    if (!res.ok) {
      toast.error("Could not add that object");
      return null;
    }
    const created = fromApi(await res.json());
    setObjects((current) => [...current, created]);
    return created;
  }

  async function patchObject(id: string, patch: Record<string, unknown>) {
    const res = await fetch(`/api/whiteboards/${whiteboardId}/notes/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orgId, ...patch }),
    });
    if (!res.ok) {
      toast.error("Could not save the board");
      return null;
    }
    const saved = fromApi(await res.json());
    setObjects((current) => {
      const next = current.map((object) => (object.id === id ? { ...object, ...saved, text: object.text, meta: { ...saved.meta, ...object.meta } } : object));
      objectsRef.current = next;
      return next;
    });
    return saved;
  }

  function remember(id: string, patch: Partial<BoardObject>) {
    setObjects((current) => {
      const next = current.map((object) => (object.id === id ? { ...object, ...patch, meta: patch.meta ? { ...object.meta, ...patch.meta } : object.meta } : object));
      objectsRef.current = next;
      return next;
    });
  }

  function scheduleSave(id: string, patch: Record<string, unknown>) {
    const existing = saveTimers.current.get(id);
    if (existing) window.clearTimeout(existing);
    saveTimers.current.set(
      id,
      window.setTimeout(() => {
        saveTimers.current.delete(id);
        void patchObject(id, patch);
      }, 350)
    );
  }

  async function removeObject(object: BoardObject) {
    if (object.kind === "connector") {
      const from = objects.find((item) => item.id === object.meta.fromId);
      const to = objects.find((item) => item.id === object.meta.toId);
      if (from?.taskId && to?.taskId) {
        await fetch(
          `/api/tasks/dependencies?orgId=${encodeURIComponent(orgId)}&blockerId=${encodeURIComponent(from.taskId)}&blockedId=${encodeURIComponent(to.taskId)}`,
          { method: "DELETE" }
        );
      }
    }
    const res = await fetch(`/api/whiteboards/${whiteboardId}/notes/${object.id}?orgId=${encodeURIComponent(orgId)}`, {
      method: "DELETE",
    });
    if (!res.ok) {
      toast.error("Could not remove that object");
      return;
    }
    setObjects((current) => current.filter((item) => item.id !== object.id));
    setSelected((current) => current.filter((id) => id !== object.id));
  }

  function drag(object: BoardObject, event: React.PointerEvent) {
    if (!canEdit) return;
    event.stopPropagation();
    const board = boardRef.current?.getBoundingClientRect();
    if (!board) return;
    const startX = event.clientX;
    const startY = event.clientY;
    const originX = object.x;
    const originY = object.y;
    function move(ev: PointerEvent) {
      const x = Math.max(0, Math.min(96, Math.round(originX + ((ev.clientX - startX) / board!.width) * 100)));
      const y = Math.max(0, Math.min(96, Math.round(originY + ((ev.clientY - startY) / board!.height) * 100)));
      setObjects((current) => current.map((item) => (item.id === object.id ? { ...item, x, y } : item)));
    }
    function up(ev: PointerEvent) {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      const x = Math.max(0, Math.min(96, Math.round(originX + ((ev.clientX - startX) / board!.width) * 100)));
      const y = Math.max(0, Math.min(96, Math.round(originY + ((ev.clientY - startY) / board!.height) * 100)));
      void patchObject(object.id, { x, y });
    }
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  }

  function resize(object: BoardObject, event: React.PointerEvent) {
    if (!canEdit) return;
    event.stopPropagation();
    const startX = event.clientX;
    const startY = event.clientY;
    const originW = object.width;
    const originH = object.height;
    function move(ev: PointerEvent) {
      const width = Math.max(80, Math.min(960, Math.round(originW + ev.clientX - startX)));
      const height = Math.max(48, Math.min(800, Math.round(originH + ev.clientY - startY)));
      setObjects((current) => current.map((item) => (item.id === object.id ? { ...item, width, height } : item)));
    }
    function up(ev: PointerEvent) {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      const width = Math.max(80, Math.min(960, Math.round(originW + ev.clientX - startX)));
      const height = Math.max(48, Math.min(800, Math.round(originH + ev.clientY - startY)));
      void patchObject(object.id, { width, height });
    }
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  }

  async function finishLink(targetId: string) {
    const sourceId = linkFrom;
    setLinkFrom(null);
    if (!sourceId || sourceId === targetId) return;
    const source = objects.find((object) => object.id === sourceId);
    const target = objects.find((object) => object.id === targetId);
    if (!source || !target || source.kind === "connector" || target.kind === "connector") return;
    const created = await createObject({
      kind: "connector",
      text: source.taskId && target.taskId ? "blocks" : "link",
      x: 0,
      y: 0,
      width: 48,
      height: 36,
      color: "#64748B",
      meta: { fromId: source.id, toId: target.id },
    });
    if (!created) return;
    if (source.taskId && target.taskId) {
      const res = await fetch("/api/tasks/dependencies", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orgId, blockerId: source.taskId, blockedId: target.taskId }),
      });
      if (!res.ok) toast.error("The line was drawn, but the task dependency was not saved");
      else toast.success("Blocking dependency saved on both tasks");
    }
  }

  async function convertSelected() {
    const chosen = objects.filter(
      (object) => selected.includes(object.id) && (object.kind === "note" || object.kind === "shape") && object.text.trim()
    );
    if (!chosen.length || !listId) {
      toast.error("Select notes with text and a destination list");
      return;
    }
    setBusy(true);
    let made = 0;
    for (const object of chosen) {
      const res = await fetch("/api/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orgId,
          listId,
          title: object.text.trim().slice(0, 500),
          assigneeIds: assigneeId === "none" ? [] : [assigneeId],
        }),
      });
      if (!res.ok) continue;
      const task = (await res.json()) as { id: string; title: string; priority: string; dueDate: string | null; status?: { name: string; color: string } | null };
      const saved = await patchObject(object.id, {
        kind: "task",
        taskId: task.id,
        text: task.title,
        width: Math.max(object.width, 200),
        height: Math.max(object.height, 120),
      });
      if (saved) {
        const snapshot: BoardTask = {
          id: task.id,
          title: task.title,
          priority: task.priority,
          dueDate: task.dueDate,
          statusName: task.status?.name ?? null,
          statusColor: task.status?.color ?? null,
        };
        setObjects((current) => current.map((item) => (item.id === object.id ? { ...item, task: snapshot, taskId: task.id, kind: "task" } : item)));
        made += 1;
      }
    }
    setBusy(false);
    setConvertOpen(false);
    setSelected([]);
    toast.success(made ? `Created ${made} task${made === 1 ? "" : "s"}` : "No tasks were created");
  }

  async function groupTopics() {
    const clusters = clusterByTopic(objects);
    if (!clusters.length) {
      toast.error("Need at least two notes that share a word longer than three letters");
      return;
    }
    setBusy(true);
    for (const cluster of clusters) {
      const membersOfCluster = objects.filter((object) => cluster.ids.includes(object.id));
      const minX = Math.max(0, Math.min(...membersOfCluster.map((object) => object.x)) - 2);
      const minY = Math.max(0, Math.min(...membersOfCluster.map((object) => object.y)) - 6);
      const maxX = Math.max(...membersOfCluster.map((object) => object.x));
      const maxY = Math.max(...membersOfCluster.map((object) => object.y));
      const width = Math.min(960, Math.round(((maxX - minX) / 100) * boardSize.width + 240));
      const height = Math.min(800, Math.round(((maxY - minY) / 100) * boardSize.height + 180));
      await createObject({
        kind: "frame",
        text: cluster.label,
        x: minX,
        y: minY,
        width,
        height,
        color: "#E2E8F0",
        meta: { badge: "Active" },
      });
    }
    setBusy(false);
    toast.success(`Grouped notes into ${clusters.length} frame${clusters.length === 1 ? "" : "s"}`);
  }

  async function changeTheme(next: string) {
    setTheme(next);
    const res = await fetch(`/api/whiteboards/${whiteboardId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orgId, theme: next }),
    });
    if (!res.ok) toast.error("Could not save the canvas theme");
  }

  async function syncOutline(direction: "push" | "pull") {
    setBusy(true);
    const res = await fetch(`/api/whiteboards/${whiteboardId}/outline`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orgId, direction, boardWidth: boardSize.width, boardHeight: boardSize.height }),
    });
    setBusy(false);
    if (!res.ok) {
      const data = (await res.json().catch(() => null)) as { error?: string } | null;
      toast.error(data?.error || "Could not sync the outline");
      return;
    }
    const data = (await res.json()) as { documentId?: string; updated?: number };
    if (data.documentId) setDocumentId(data.documentId);
    if (direction === "pull") {
      router.refresh();
      toast.success(`Updated ${data.updated ?? 0} item${data.updated === 1 ? "" : "s"} from the document`);
    } else {
      toast.success("Outline written to the linked document");
    }
  }

  async function refreshSummary() {
    const res = await fetch(`/api/whiteboards/${whiteboardId}/summary?orgId=${orgId}`);
    if (!res.ok) {
      toast.error("Could not refresh task counts");
      return;
    }
    setSummary(await res.json());
  }

  async function renameTask(object: BoardObject, title: string) {
    if (!object.taskId) return;
    const res = await fetch(`/api/tasks/${object.taskId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title }),
    });
    if (!res.ok) {
      toast.error("Could not rename the task");
      return;
    }
    setObjects((current) =>
      current.map((item) =>
        item.id === object.id ? { ...item, text: title, task: item.task ? { ...item.task, title } : item.task } : item
      )
    );
  }

  const themeClass =
    theme === "dark"
      ? "bg-slate-950"
      : theme === "plain"
        ? "bg-card"
        : theme === "dots"
          ? "bg-[radial-gradient(circle,_#cbd5e1_1px,_transparent_1px)] bg-[size:22px_22px] bg-slate-50"
          : "bg-[linear-gradient(to_right,_#e2e8f0_1px,_transparent_1px),linear-gradient(to_bottom,_#e2e8f0_1px,_transparent_1px)] bg-[size:24px_24px] bg-slate-50";

  const slide = presentIndex === null ? null : frames[presentIndex];
  const slideItems = slide
    ? objects.filter((object) => containsObject(slide, object, boardSize.width, boardSize.height) && !hidden.has(object.id))
    : [];

  return (
    <div className="flex h-full min-h-0 flex-col gap-3 p-4 md:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <Link href={`/app/${orgId}/whiteboards`} className="text-sm text-muted-foreground hover:underline">
            All whiteboards
          </Link>
          <h1 className="truncate text-2xl font-semibold tracking-tight">{title}</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          {canEdit ? (
            <>
              <Button size="sm" onClick={() => void createObject({ kind: "note", text: "" })}>
                Note
              </Button>
              <Button size="sm" variant="outline" onClick={() => void createObject({ kind: "shape", text: "", meta: { shape: "rect" }, color: "#E0E7FF", width: 180, height: 100 })}>
                Rectangle
              </Button>
              <Button size="sm" variant="outline" onClick={() => void createObject({ kind: "shape", text: "", meta: { shape: "ellipse" }, color: "#DCFCE7", width: 180, height: 100 })}>
                Ellipse
              </Button>
              <Button size="sm" variant="outline" onClick={() => void createObject({ kind: "frame", text: "Frame", color: "#E2E8F0", width: 420, height: 260, meta: { badge: "Draft" } })}>
                Frame
              </Button>
              <Button size="sm" variant="outline" onClick={() => void createObject({ kind: "table", text: "Table", width: 340, height: 180, color: "#FFFFFF" })}>
                Table
              </Button>
              <Button size="sm" variant="outline" onClick={() => void createObject({ kind: "widget", text: "Task summary", width: 220, height: 140, color: "#EEF2FF" })}>
                Task summary
              </Button>
              <Button size="sm" variant="outline" onClick={() => void groupTopics()} disabled={busy}>
                Group by topic
              </Button>
              <Button size="sm" variant="outline" onClick={() => setConvertOpen(true)} disabled={!selected.length}>
                Convert to tasks
              </Button>
            </>
          ) : null}
          <Button size="sm" variant="outline" onClick={() => setPresentIndex(frames.length ? 0 : null)} disabled={!frames.length}>
            Present
          </Button>
          {canArchive ? (
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                void (async () => {
                  const res = await fetch(`/api/whiteboards/${whiteboardId}`, {
                    method: "PATCH",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ orgId, archived: true }),
                  });
                  if (!res.ok) {
                    toast.error("Could not archive the whiteboard");
                    return;
                  }
                  router.push(`/app/${orgId}/whiteboards`);
                  router.refresh();
                })();
              }}
            >
              Archive
            </Button>
          ) : null}
        </div>
      </div>

      {canEdit ? (
        <div className="flex flex-wrap items-center gap-2">
          {THEMES.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => void changeTheme(item.id)}
              className={`rounded-md border px-2 py-1 text-xs ${theme === item.id ? "border-primary bg-accent" : "border-border"}`}
            >
              {item.label}
            </button>
          ))}
          <Input
            value={taskQuery}
            onChange={(event) => setTaskQuery(event.target.value)}
            placeholder="Search a task to place on the board"
            aria-label="Search a task to place on the board"
            className="h-8 max-w-xs"
          />
          {documentId ? (
            <Link href={`/app/${orgId}/documents/${documentId}`} className="text-xs text-primary hover:underline">
              Linked outline
            </Link>
          ) : null}
          <Button size="sm" variant="ghost" onClick={() => void syncOutline("push")} disabled={busy}>
            Push outline
          </Button>
          <Button size="sm" variant="ghost" onClick={() => void syncOutline("pull")} disabled={busy || !documentId}>
            Pull outline
          </Button>
        </div>
      ) : null}

      {taskHits.length ? (
        <div className="flex flex-wrap gap-2">
          {taskHits.map((hit) => (
            <button
              key={hit.id}
              type="button"
              className="rounded-md border border-border bg-card px-2 py-1 text-xs hover:bg-muted"
              onClick={() => {
                void createObject({ kind: "task", text: hit.title, taskId: hit.id, width: 220, height: 120, color: "#FFFFFF" });
                setTaskQuery("");
                setTaskHits([]);
              }}
            >
              Add {hit.title}
            </button>
          ))}
        </div>
      ) : null}

      {linkFrom ? <p className="text-sm text-muted-foreground">Click another card to connect. Escape cancels. A line between task cards saves a blocking dependency.</p> : null}

      <div ref={boardRef} className={`relative min-h-[640px] flex-1 overflow-hidden rounded-lg border border-border ${themeClass}`}>
        <svg className="pointer-events-none absolute inset-0 h-full w-full">
          {objects
            .filter((object) => object.kind === "connector")
            .map((connector) => {
              const from = objects.find((object) => object.id === connector.meta.fromId);
              const to = objects.find((object) => object.id === connector.meta.toId);
              if (!from || !to || hidden.has(from.id) || hidden.has(to.id)) return null;
              const x1 = (from.x / 100) * boardSize.width + from.width / 2;
              const y1 = (from.y / 100) * boardSize.height + from.height / 2;
              const x2 = (to.x / 100) * boardSize.width + to.width / 2;
              const y2 = (to.y / 100) * boardSize.height + to.height / 2;
              return (
                <g key={connector.id}>
                  <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={theme === "dark" ? "#94a3b8" : "#475569"} strokeWidth="2" markerEnd="url(#arrow)" />
                  <text x={(x1 + x2) / 2} y={(y1 + y2) / 2 - 6} fontSize="11" fill={theme === "dark" ? "#e2e8f0" : "#334155"}>
                    {connector.text}
                  </text>
                </g>
              );
            })}
          <defs>
            <marker id="arrow" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
              <path d="M0,0 L6,3 L0,6 Z" fill={theme === "dark" ? "#94a3b8" : "#475569"} />
            </marker>
          </defs>
        </svg>

        {objects
          .filter((object) => object.kind !== "connector" && !hidden.has(object.id))
          .slice()
          .sort((a, b) => (a.kind === "frame" ? 0 : 1) - (b.kind === "frame" ? 0 : 1))
          .map((object) => {
            const shape = String(object.meta.shape || "rect");
            const shapeClass = object.kind === "shape" && shape === "ellipse" ? "rounded-full" : "rounded-md";
            const diamond = object.kind === "shape" && shape === "diamond";
            const named = NAMED[object.color];
            return (
              <article
                key={object.id}
                className={`absolute border text-slate-900 shadow-sm ${shapeClass} ${named ?? "bg-white"} ${
                  selected.includes(object.id) ? "ring-2 ring-primary" : "border-black/10"
                } ${object.kind === "frame" ? "z-0" : "z-10"}`}
                style={{
                  left: `${object.x}%`,
                  top: `${object.y}%`,
                  width: object.width,
                  height: object.meta.collapsed === true ? 48 : object.height,
                  backgroundColor: named ? undefined : object.color,
                  clipPath: diamond ? "polygon(50% 8%, 92% 50%, 50% 92%, 8% 50%)" : undefined,
                }}
                onClick={() => {
                  if (linkFrom && linkFrom !== object.id) {
                    void finishLink(object.id);
                    return;
                  }
                  setSelected((current) => (current.includes(object.id) ? current.filter((id) => id !== object.id) : [...current, object.id]));
                }}
              >
                <div className="flex items-center justify-between gap-1 px-2 pt-1">
                  <button type="button" className="cursor-grab text-[10px] uppercase tracking-wide text-black/50" onPointerDown={(event) => drag(object, event)}>
                    Move
                  </button>
                  {object.kind === "frame" ? (
                    <button
                      type="button"
                      className="rounded bg-black/10 px-1.5 text-[10px]"
                      onClick={(event) => {
                        event.stopPropagation();
                        const order = ["Draft", "Active", "Review", "Done"];
                        const current = String(object.meta.badge || "Draft");
                        const badge = order[(order.indexOf(current) + 1) % order.length];
                        setObjects((items) => items.map((item) => (item.id === object.id ? { ...item, meta: { ...item.meta, badge } } : item)));
                        void patchObject(object.id, { meta: { ...object.meta, badge } });
                      }}
                    >
                      {String(object.meta.badge || "Frame")}
                    </button>
                  ) : null}
                  {duplicates.has(object.id) ? <span className="text-[10px] text-amber-800">Duplicate</span> : null}
                  {canEdit ? (
                    <button type="button" className="text-xs text-black/60" onClick={(event) => { event.stopPropagation(); void removeObject(object); }}>
                      Remove
                    </button>
                  ) : null}
                </div>
                {object.kind === "task" ? (
                  <div className="px-2 pb-2">
                    <Input
                      value={object.task?.title || object.text}
                      aria-label="Task title"
                      readOnly={!canEdit}
                      className="h-8 border-none bg-transparent px-0 shadow-none focus-visible:ring-0"
                      onClick={(event) => event.stopPropagation()}
                      onChange={(event) => {
                        const title = event.target.value;
                        setObjects((current) =>
                          current.map((item) =>
                            item.id === object.id ? { ...item, text: title, task: item.task ? { ...item.task, title } : item.task } : item
                          )
                        );
                      }}
                      onBlur={(event) => {
                        if (canEdit) void renameTask(object, event.currentTarget.value.trim() || object.text);
                      }}
                    />
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span>{object.task?.statusName ?? "No status"}</span>
                      <span>{formatDate(object.task?.dueDate) ?? ""}</span>
                    </div>
                    <Link href={`/app/${orgId}/tasks/${object.taskId}`} className="text-[11px] text-primary hover:underline" onClick={(event) => event.stopPropagation()}>
                      Open task
                    </Link>
                  </div>
                ) : object.kind === "table" ? (
                  <div className="grid gap-1 px-2 pb-2" onClick={(event) => event.stopPropagation()}>
                    {tableRows(object.meta).map((row, rowIndex) => (
                      <div key={rowIndex} className="grid grid-cols-3 gap-1">
                        {row.slice(0, 3).map((cell, cellIndex) => (
                          <input
                            key={cellIndex}
                            value={cell}
                            aria-label={`Row ${rowIndex + 1} column ${cellIndex + 1}`}
                            readOnly={!canEdit}
                            className="h-7 rounded border border-black/10 bg-white/70 px-1 text-xs"
                            onChange={(event) => {
                              const currentMeta = objectsRef.current.find((item) => item.id === object.id)?.meta ?? object.meta;
                              const rows = tableRows(currentMeta).map((line) => [...line]);
                              rows[rowIndex][cellIndex] = event.target.value;
                              const meta = { ...currentMeta, rows };
                              remember(object.id, { meta });
                              scheduleSave(object.id, { meta });
                            }}
                            onBlur={(event) => {
                              if (!canEdit) return;
                              const currentMeta = objectsRef.current.find((item) => item.id === object.id)?.meta ?? object.meta;
                              const rows = tableRows(currentMeta).map((line) => [...line]);
                              rows[rowIndex][cellIndex] = event.currentTarget.value;
                              const meta = { ...currentMeta, rows };
                              remember(object.id, { meta });
                              const pending = saveTimers.current.get(object.id);
                              if (pending) window.clearTimeout(pending);
                              saveTimers.current.delete(object.id);
                              void patchObject(object.id, { meta });
                            }}
                          />
                        ))}
                      </div>
                    ))}
                  </div>
                ) : object.kind === "widget" ? (
                  <div className="space-y-1 px-3 pb-2 text-sm">
                    <div>Open {summary.open}</div>
                    <div>Due today {summary.dueToday}</div>
                    <div>Overdue {summary.overdue}</div>
                    <button type="button" className="text-xs text-primary" onClick={(event) => { event.stopPropagation(); void refreshSummary(); }}>
                      Refresh
                    </button>
                  </div>
                ) : (
                  <Textarea
                    value={object.text}
                    readOnly={!canEdit}
                    aria-label={object.kind === "frame" ? "Frame title" : "Text"}
                    onClick={(event) => event.stopPropagation()}
                    onChange={(event) => {
                      const text = event.target.value;
                      remember(object.id, { text });
                      scheduleSave(object.id, { text });
                    }}
                    onBlur={(event) => {
                      if (!canEdit) return;
                      const text = event.currentTarget.value;
                      remember(object.id, { text });
                      const pending = saveTimers.current.get(object.id);
                      if (pending) window.clearTimeout(pending);
                      saveTimers.current.delete(object.id);
                      void patchObject(object.id, { text });
                    }}
                    className="min-h-16 resize-none border-none bg-transparent px-2 py-1 text-sm shadow-none focus-visible:ring-0"
                  />
                )}
                {canEdit && (object.kind === "task" || object.kind === "shape" || object.kind === "note") ? (
                  <button
                    type="button"
                    aria-label="Connect from this card"
                    className="absolute -right-2 top-1/2 h-4 w-4 -translate-y-1/2 rounded-full border border-slate-500 bg-white"
                    onClick={(event) => {
                      event.stopPropagation();
                      setLinkFrom(object.id);
                    }}
                  />
                ) : null}
                {canEdit && object.kind === "frame" ? (
                  <button
                    type="button"
                    className="absolute right-2 top-7 text-[10px] text-black/60"
                    onClick={(event) => {
                      event.stopPropagation();
                      const collapsed = object.meta.collapsed !== true;
                      setObjects((current) => current.map((item) => (item.id === object.id ? { ...item, meta: { ...item.meta, collapsed } } : item)));
                      void patchObject(object.id, { meta: { ...object.meta, collapsed } });
                    }}
                  >
                    {object.meta.collapsed === true ? "Expand" : "Collapse"}
                  </button>
                ) : null}
                {canEdit ? (
                  <button
                    type="button"
                    aria-label="Resize"
                    className="absolute bottom-1 right-1 h-3 w-3 cursor-nwse-resize rounded-sm bg-black/20"
                    onPointerDown={(event) => resize(object, event)}
                  />
                ) : null}
              </article>
            );
          })}
      </div>

      {objects.some((object) => object.kind === "connector") ? (
        <div className="flex flex-wrap gap-2 text-xs">
          {objects
            .filter((object) => object.kind === "connector")
            .map((connector) => {
              const from = objects.find((object) => object.id === connector.meta.fromId);
              const to = objects.find((object) => object.id === connector.meta.toId);
              return (
                <span key={connector.id} className="inline-flex items-center gap-2 rounded border border-border px-2 py-1">
                  {(from?.task?.title || from?.text || "Card")} {connector.text} {(to?.task?.title || to?.text || "Card")}
                  {canEdit ? (
                    <button type="button" className="text-muted-foreground hover:text-foreground" onClick={() => void removeObject(connector)}>
                      Remove
                    </button>
                  ) : null}
                </span>
              );
            })}
        </div>
      ) : null}

      {convertOpen ? (
        <div className="rounded-lg border border-border bg-card p-3">
          <h2 className="text-sm font-semibold">Convert selected notes into tasks</h2>
          <p className="mb-2 text-xs text-muted-foreground">Each selected note or shape with text becomes a task in the chosen list, and the card stays linked to that task.</p>
          <div className="flex flex-wrap gap-2">
            <Select value={listId} onValueChange={setListId}>
              <SelectTrigger className="w-64" aria-label="Destination list">
                <SelectValue placeholder="List" />
              </SelectTrigger>
              <SelectContent>
                {lists.map((list) => (
                  <SelectItem key={list.id} value={list.id}>
                    {list.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={assigneeId} onValueChange={setAssigneeId}>
              <SelectTrigger className="w-48" aria-label="Assignee">
                <SelectValue placeholder="Assignee" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Unassigned</SelectItem>
                {members.map((member) => (
                  <SelectItem key={member.id} value={member.id}>
                    {member.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button size="sm" onClick={() => void convertSelected()} disabled={busy}>
              Create tasks
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setConvertOpen(false)}>
              Cancel
            </Button>
          </div>
        </div>
      ) : null}

      {slide ? (
        <div className="fixed inset-0 z-50 flex flex-col bg-background p-6">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <div className="text-xs uppercase tracking-wide text-muted-foreground">
                Frame {presentIndex! + 1} of {frames.length}
              </div>
              <h2 className="text-2xl font-semibold">{slide.text || "Frame"}</h2>
            </div>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" onClick={() => setPresentIndex((index) => Math.max(0, (index ?? 0) - 1))} disabled={presentIndex === 0}>
                Previous
              </Button>
              <Button size="sm" variant="outline" onClick={() => setPresentIndex((index) => Math.min(frames.length - 1, (index ?? 0) + 1))} disabled={presentIndex === frames.length - 1}>
                Next
              </Button>
              <Button size="sm" onClick={() => setPresentIndex(null)}>
                Close
              </Button>
            </div>
          </div>
          <div className="flex-1 space-y-3 overflow-auto rounded-lg border border-border p-6">
            {slideItems.length ? (
              slideItems.map((object) => (
                <div key={object.id} className="rounded-md border border-border p-3">
                  <div className="text-xs uppercase text-muted-foreground">{object.kind}</div>
                  <div className="text-lg">{object.kind === "task" ? object.task?.title || object.text : object.text || "Untitled"}</div>
                  {object.task?.statusName ? <div className="text-sm text-muted-foreground">{object.task.statusName}</div> : null}
                </div>
              ))
            ) : (
              <p className="text-sm text-muted-foreground">Nothing sits inside this frame yet. Move notes onto it, then present again.</p>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
