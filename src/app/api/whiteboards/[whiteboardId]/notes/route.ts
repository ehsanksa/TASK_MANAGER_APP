import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireOrgMembership } from "@/lib/api-helpers";

const createSchema = z.object({
  orgId: z.string().min(1),
  text: z.string().max(2000).optional(),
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

  const count = board._count.notes;
  const note = await prisma.whiteboardNote.create({
    data: {
      whiteboardId,
      text: parsed.data.text ?? "",
      x: 8 + (count % 4) * 18,
      y: 8 + (count % 3) * 22,
      color: colors[count % colors.length],
    },
  });
  return NextResponse.json(note, { status: 201 });
}
