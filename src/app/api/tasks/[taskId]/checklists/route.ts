import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getOrgIdFromTask, requireOrgMembership } from "@/lib/api-helpers";

const schema = z.object({
  name: z.string().trim().min(1).max(80).optional(),
});

type RouteContext = { params: Promise<{ taskId: string }> };

export async function POST(request: Request, context: RouteContext) {
  const { taskId } = await context.params;
  const orgId = await getOrgIdFromTask(taskId);
  if (!orgId) return NextResponse.json({ error: "Task not found" }, { status: 404 });

  const access = await requireOrgMembership(orgId, "edit");
  if ("error" in access) return access.error;

  const body = await request.json().catch(() => ({}));
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid checklist" }, { status: 400 });
  }

  const count = await prisma.checklist.count({ where: { taskId } });
  const checklist = await prisma.checklist.create({
    data: {
      taskId,
      name: parsed.data.name?.trim() || "Checklist",
      sortOrder: count,
    },
    include: { items: true },
  });

  await prisma.activity.create({
    data: {
      taskId,
      orgId,
      actorId: access.session.user.id,
      action: "added a checklist",
      details: JSON.stringify({ checklistId: checklist.id }),
    },
  });

  return NextResponse.json(checklist, { status: 201 });
}
