import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireOrgMembership } from "@/lib/api-helpers";
import { buildOutline, parseMeta, parseOutline, type BoardKind, type BoardObject } from "@/lib/whiteboard";

const schema = z.object({
  orgId: z.string().min(1),
  direction: z.enum(["push", "pull"]),
  boardWidth: z.number().positive().max(8000).default(1200),
  boardHeight: z.number().positive().max(8000).default(800),
});

type RouteContext = { params: Promise<{ whiteboardId: string }> };

function toObject(note: {
  id: string;
  kind: string;
  text: string;
  x: number;
  y: number;
  width: number;
  height: number;
  color: string;
  taskId: string | null;
  meta: string;
  task: { id: string; title: string } | null;
}): BoardObject {
  return {
    id: note.id,
    kind: (note.kind as BoardKind) || "note",
    text: note.text,
    x: note.x,
    y: note.y,
    width: note.width,
    height: note.height,
    color: note.color,
    taskId: note.taskId,
    meta: parseMeta(note.meta),
    task: note.task
      ? { id: note.task.id, title: note.task.title, priority: "NORMAL", dueDate: null, statusName: null, statusColor: null }
      : null,
  };
}

export async function POST(request: Request, context: RouteContext) {
  const { whiteboardId } = await context.params;
  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid outline request" }, { status: 400 });
  }

  const access = await requireOrgMembership(parsed.data.orgId, "edit");
  if ("error" in access) return access.error;

  const board = await prisma.whiteboard.findFirst({
    where: { id: whiteboardId, organizationId: parsed.data.orgId, archived: false },
    include: {
      notes: { include: { task: { select: { id: true, title: true } } } },
    },
  });
  if (!board) return NextResponse.json({ error: "Whiteboard not found" }, { status: 404 });

  const objects = board.notes.map(toObject);

  if (parsed.data.direction === "push") {
    const outline = buildOutline(objects, parsed.data.boardWidth, parsed.data.boardHeight);
    const title = `${board.title} outline`;
    let documentId = board.documentId;
    if (documentId) {
      const existing = await prisma.document.findFirst({
        where: { id: documentId, organizationId: parsed.data.orgId, archived: false },
      });
      if (!existing) documentId = null;
    }
    if (documentId) {
      await prisma.document.update({ where: { id: documentId }, data: { body: outline, title } });
    } else {
      const created = await prisma.document.create({
        data: {
          organizationId: parsed.data.orgId,
          title,
          body: outline,
          authorId: access.session.user.id,
        },
      });
      documentId = created.id;
      await prisma.whiteboard.update({ where: { id: board.id }, data: { documentId } });
    }
    return NextResponse.json({ documentId, body: outline });
  }

  if (!board.documentId) {
    return NextResponse.json({ error: "Push the board to a document before pulling changes back" }, { status: 400 });
  }
  const document = await prisma.document.findFirst({
    where: { id: board.documentId, organizationId: parsed.data.orgId, archived: false },
  });
  if (!document) return NextResponse.json({ error: "Linked document was not found" }, { status: 404 });

  const parsedOutline = parseOutline(document.body);
  const byId = new Map(board.notes.map((note) => [note.id, note]));
  let updated = 0;
  for (const frame of parsedOutline.frames) {
    const note = byId.get(frame.id);
    if (!note || note.kind !== "frame" || note.text === frame.title) continue;
    await prisma.whiteboardNote.update({ where: { id: note.id }, data: { text: frame.title } });
    updated += 1;
  }
  for (const item of parsedOutline.items) {
    const note = byId.get(item.id);
    if (!note || item.text === "(empty)") continue;
    if (note.kind === "task" && note.taskId && note.task && note.task.title !== item.text) {
      await prisma.task.update({ where: { id: note.taskId }, data: { title: item.text.slice(0, 500) } });
      updated += 1;
    } else if (note.kind !== "task" && note.text !== item.text) {
      await prisma.whiteboardNote.update({ where: { id: note.id }, data: { text: item.text.slice(0, 2000) } });
      updated += 1;
    }
  }
  return NextResponse.json({ documentId: document.id, updated });
}
