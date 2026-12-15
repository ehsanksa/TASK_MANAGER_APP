import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getOrgIdFromTask, requireOrgMembership } from "@/lib/api-helpers";
import { BOARD_KINDS } from "@/lib/whiteboard";

const patchSchema = z.object({
  orgId: z.string().min(1),
  text: z.string().max(4000).optional(),
  kind: z.enum(BOARD_KINDS).optional(),
  x: z.number().int().min(0).max(100).optional(),
  y: z.number().int().min(0).max(100).optional(),
  width: z.number().int().min(48).max(960).optional(),
  height: z.number().int().min(36).max(800).optional(),
  color: z.string().trim().max(20).optional(),
  taskId: z.string().min(1).nullable().optional(),
  meta: z.record(z.string(), z.unknown()).optional(),
});

type RouteContext = { params: Promise<{ whiteboardId: string; noteId: string }> };

async function loadNote(whiteboardId: string, noteId: string, orgId: string) {
  return prisma.whiteboardNote.findFirst({
    where: {
      id: noteId,
      whiteboardId,
      whiteboard: { organizationId: orgId, archived: false },
    },
  });
}

export async function PATCH(request: Request, context: RouteContext) {
  const { whiteboardId, noteId } = await context.params;
  const body = await request.json().catch(() => null);
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid note" }, { status: 400 });
  }

  const access = await requireOrgMembership(parsed.data.orgId, "edit");
  if ("error" in access) return access.error;

  const existing = await loadNote(whiteboardId, noteId, parsed.data.orgId);
  if (!existing) return NextResponse.json({ error: "Note not found" }, { status: 404 });

  if (parsed.data.taskId) {
    const taskOrg = await getOrgIdFromTask(parsed.data.taskId);
    if (taskOrg !== parsed.data.orgId) return NextResponse.json({ error: "Task not found" }, { status: 404 });
  }

  const note = await prisma.whiteboardNote.update({
    where: { id: noteId },
    data: {
      text: parsed.data.text,
      kind: parsed.data.kind,
      x: parsed.data.x,
      y: parsed.data.y,
      width: parsed.data.width,
      height: parsed.data.height,
      color: parsed.data.color,
      taskId: parsed.data.taskId,
      meta: parsed.data.meta ? JSON.stringify(parsed.data.meta) : undefined,
    },
    include: {
      task: { select: { id: true, title: true, priority: true, dueDate: true, status: { select: { name: true, color: true } } } },
    },
  });
  return NextResponse.json(note);
}

export async function DELETE(request: Request, context: RouteContext) {
  const { whiteboardId, noteId } = await context.params;
  const orgId = new URL(request.url).searchParams.get("orgId") || "";
  if (!orgId) return NextResponse.json({ error: "orgId is required" }, { status: 400 });

  const access = await requireOrgMembership(orgId, "edit");
  if ("error" in access) return access.error;

  const existing = await loadNote(whiteboardId, noteId, orgId);
  if (!existing) return NextResponse.json({ error: "Note not found" }, { status: 404 });

  await prisma.whiteboardNote.delete({ where: { id: noteId } });
  return NextResponse.json({ ok: true });
}
