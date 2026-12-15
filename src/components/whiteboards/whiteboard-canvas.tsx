"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

type Note = { id: string; text: string; x: number; y: number; color: string };

const colors: Record<string, string> = {
  amber: "bg-amber-100",
  sky: "bg-sky-100",
  emerald: "bg-emerald-100",
};

export function WhiteboardCanvas({
  orgId,
  whiteboardId,
  title,
  initialNotes,
  canEdit,
  canArchive,
}: {
  orgId: string;
  whiteboardId: string;
  title: string;
  initialNotes: Note[];
  canEdit: boolean;
  canArchive: boolean;
}) {
  const router = useRouter();
  const boardRef = useRef<HTMLDivElement>(null);
  const [notes, setNotes] = useState(initialNotes);
  const [adding, setAdding] = useState(false);

  async function addNote() {
    setAdding(true);
    try {
      const res = await fetch(`/api/whiteboards/${whiteboardId}/notes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orgId, text: "" }),
      });
      if (!res.ok) throw new Error("Failed");
      const note = (await res.json()) as Note;
      setNotes((current) => [...current, note]);
    } catch {
      toast.error("Could not add a note");
    } finally {
      setAdding(false);
    }
  }

  async function patchNote(noteId: string, patch: Partial<Pick<Note, "text" | "x" | "y">>) {
    const res = await fetch(`/api/whiteboards/${whiteboardId}/notes/${noteId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orgId, ...patch }),
    });
    if (!res.ok) toast.error("Could not save the note");
  }

  async function removeNote(noteId: string) {
    const res = await fetch(`/api/whiteboards/${whiteboardId}/notes/${noteId}?orgId=${encodeURIComponent(orgId)}`, {
      method: "DELETE",
    });
    if (!res.ok) {
      toast.error("Could not remove the note");
      return;
    }
    setNotes((current) => current.filter((note) => note.id !== noteId));
  }

  function drag(note: Note, event: React.PointerEvent<HTMLButtonElement>) {
    if (!canEdit) return;
    const board = boardRef.current?.getBoundingClientRect();
    if (!board) return;
    const startX = event.clientX;
    const startY = event.clientY;
    const originX = note.x;
    const originY = note.y;
    function move(ev: PointerEvent) {
      const x = Math.max(0, Math.min(90, Math.round(originX + ((ev.clientX - startX) / board!.width) * 100)));
      const y = Math.max(0, Math.min(90, Math.round(originY + ((ev.clientY - startY) / board!.height) * 100)));
      setNotes((current) => current.map((item) => (item.id === note.id ? { ...item, x, y } : item)));
    }
    function up(ev: PointerEvent) {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      const x = Math.max(0, Math.min(90, Math.round(originX + ((ev.clientX - startX) / board!.width) * 100)));
      const y = Math.max(0, Math.min(90, Math.round(originY + ((ev.clientY - startY) / board!.height) * 100)));
      void patchNote(note.id, { x, y });
    }
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  }

  return (
    <div className="flex h-full min-h-0 flex-col gap-3 p-4 md:p-6">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <Link href={`/app/${orgId}/whiteboards`} className="text-sm text-muted-foreground hover:underline">
            All whiteboards
          </Link>
          <h1 className="truncate text-2xl font-semibold tracking-tight">{title}</h1>
        </div>
        <div className="flex gap-2">
          {canEdit ? (
            <Button size="sm" onClick={() => void addNote()} disabled={adding}>
              {adding ? "Adding…" : "Add note"}
            </Button>
          ) : null}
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
      <div ref={boardRef} className="relative min-h-[640px] flex-1 overflow-hidden rounded-lg border border-border bg-muted/40">
        {notes.map((note) => (
          <article
            key={note.id}
            className={`absolute w-44 rounded-md border border-black/10 p-2 shadow-sm ${colors[note.color] ?? colors.amber}`}
            style={{ left: `${note.x}%`, top: `${note.y}%` }}
          >
            <div className="mb-1 flex items-center justify-between">
              <button
                type="button"
                className="cursor-grab text-[10px] uppercase tracking-wide text-black/50"
                onPointerDown={(event) => drag(note, event)}
                aria-label="Move note"
              >
                Move
              </button>
              {canEdit ? (
                <button type="button" className="text-xs text-black/60 hover:text-black" onClick={() => void removeNote(note.id)}>
                  Remove
                </button>
              ) : null}
            </div>
            <Textarea
              value={note.text}
              onChange={(event) => {
                const text = event.target.value;
                setNotes((current) => current.map((item) => (item.id === note.id ? { ...item, text } : item)));
              }}
              onBlur={() => {
                if (canEdit) void patchNote(note.id, { text: note.text });
              }}
              readOnly={!canEdit}
              aria-label="Note"
              className="min-h-20 border-none bg-transparent p-0 text-sm shadow-none focus-visible:ring-0"
            />
          </article>
        ))}
      </div>
    </div>
  );
}
