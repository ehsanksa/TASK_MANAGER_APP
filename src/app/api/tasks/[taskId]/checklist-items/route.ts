import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getOrgIdFromTask, requireOrgMembership } from "@/lib/api-helpers";

const createSchema = z.object({
  checklistId: z.string().min(1),
  text: z.string().trim().min(1).max(300),
});

const patchSchema = z.object({
  itemId: z.string().min(1),
  completed: z.boolean(),
});

type RouteContext = { params: Promise<{ taskId: string }> };

export async function POST(request: Request, context: RouteContext) {
  const { taskId } = await context.params;
  const orgId = await getOrgIdFromTask(taskId);
  if (!orgId) return NextResponse.json({ error: "Task not found" }, { status: 404 });

  const access = await requireOrgMembership(orgId, "edit");
  if ("error" in access) return access.error;

  const body = await request.json().catch(() => null);
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Checklist item text is required" }, { status: 400 });
  }

  const checklist = await prisma.checklist.findFirst({
    where: { id: parsed.data.checklistId, taskId },
  });
  if (!checklist) return NextResponse.json({ error: "Checklist not found" }, { status: 404 });

  const count = await prisma.checklistItem.count({ where: { checklistId: checklist.id } });
  const item = await prisma.checklistItem.create({
    data: {
      checklistId: checklist.id,
      text: parsed.data.text,
      sortOrder: count,
    },
  });
  return NextResponse.json(item, { status: 201 });
}

export async function PATCH(request: Request, context: RouteContext) {
  const { taskId } = await context.params;
  const orgId = await getOrgIdFromTask(taskId);
  if (!orgId) return NextResponse.json({ error: "Task not found" }, { status: 404 });

  const access = await requireOrgMembership(orgId, "edit");
  if ("error" in access) return access.error;

  const body = await request.json().catch(() => null);
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid checklist item" }, { status: 400 });
  }

  const item = await prisma.checklistItem.findFirst({
    where: { id: parsed.data.itemId, checklist: { taskId } },
  });
  if (!item) return NextResponse.json({ error: "Item not found" }, { status: 404 });

  const updated = await prisma.checklistItem.update({
    where: { id: item.id },
    data: { completed: parsed.data.completed },
  });
  return NextResponse.json(updated);
}
