import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getOrgIdFromTask, requireOrgMembership } from "@/lib/api-helpers";
import { BOARD_KINDS } from "@/lib/whiteboard";

const createSchema = z.object({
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

const colors = ["amber", "sky", "emerald"] as const;

type RouteContext = { params: Promise<{ whiteboardId: string }> };

export async function POST(request: Request, context: RouteContext) {
  const { whiteboardId } = await context.params;
  const body = await request.json().catch(() => null);
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid note" }, { status: 400 });
  }

  const access = await requireOrgMembership(parsed.data.orgId, "create");
  if ("error" in access) return access.error;

  const board = await prisma.whiteboard.findFirst({
    where: { id: whiteboardId, organizationId: parsed.data.orgId, archived: false },
    include: { _count: { select: { notes: true } } },
  });
  if (!board) return NextResponse.json({ error: "Whiteboard not found" }, { status: 404 });

  if (parsed.data.taskId) {
    const taskOrg = await getOrgIdFromTask(parsed.data.taskId);
    if (taskOrg !== parsed.data.orgId) return NextResponse.json({ error: "Task not found" }, { status: 404 });
  }

  const count = board._count.notes;
  const note = await prisma.whiteboardNote.create({
    data: {
      whiteboardId,
      kind: parsed.data.kind ?? "note",
      text: parsed.data.text ?? "",
      x: parsed.data.x ?? 8 + (count % 4) * 18,
      y: parsed.data.y ?? 8 + (count % 3) * 22,
      width: parsed.data.width ?? (parsed.data.kind === "frame" ? 420 : parsed.data.kind === "table" ? 320 : 176),
      height: parsed.data.height ?? (parsed.data.kind === "frame" ? 260 : parsed.data.kind === "table" ? 160 : 120),
      color: parsed.data.color ?? colors[count % colors.length],
      taskId: parsed.data.taskId ?? null,
      meta: JSON.stringify(parsed.data.meta ?? {}),
    },
    include: {
      task: { select: { id: true, title: true, priority: true, dueDate: true, status: { select: { name: true, color: true } } } },
    },
  });
  return NextResponse.json(note, { status: 201 });
}
