import { NextResponse } from "next/server";
import { NotificationType, Priority, Prisma } from "@prisma/client";
import { z } from "zod";
import { domainErrorStatus } from "@/interfaces/http/domain-error";
import { work } from "@/infrastructure/composition/work";
import { prisma } from "@/lib/prisma";
import { taskInclude } from "@/lib/hierarchy";
import { getOrgIdFromList, requireOrgMembership } from "@/lib/api-helpers";
import { notifyTaskUsers } from "@/lib/notify";

const createSchema = z.object({
  orgId: z.string().min(1),
  listId: z.string().min(1),
  title: z.string().trim().min(1).max(500),
  description: z.string().optional().nullable(),
  priority: z.nativeEnum(Priority).optional(),
  statusId: z.string().optional().nullable(),
  dueDate: z.string().optional().nullable(),
  startDate: z.string().optional().nullable(),
  assigneeIds: z.array(z.string()).optional(),
  parentId: z.string().optional().nullable(),
  tags: z.array(z.string()).optional(),
});

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const listId = searchParams.get("listId");
  const assigneeId = searchParams.get("assigneeId");
  const orgId = searchParams.get("orgId");

  if (!listId && !assigneeId && !orgId) {
    return NextResponse.json(
      { error: "listId, assigneeId, or orgId is required" },
      { status: 400 }
    );
  }

  let resolvedOrgId = orgId;

  if (listId) {
    const listOrgId = await getOrgIdFromList(listId);
    if (!listOrgId) {
      return NextResponse.json({ error: "List not found" }, { status: 404 });
    }
    if (orgId && orgId !== listOrgId) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    resolvedOrgId = listOrgId;
  }

  if (!resolvedOrgId) {
    return NextResponse.json({ error: "orgId is required" }, { status: 400 });
  }

  const access = await requireOrgMembership(resolvedOrgId, "view");
  if ("error" in access) return access.error;

  const where: Prisma.TaskWhereInput = {
    archived: false,
    list: {
      OR: [
        { folder: { space: { workspace: { organizationId: resolvedOrgId } } } },
        { space: { workspace: { organizationId: resolvedOrgId } } },
      ],
    },
  };

  if (listId) where.listId = listId;
  if (assigneeId) {
    where.assignees = { some: { userId: assigneeId } };
  }

  const tasks = await prisma.task.findMany({
    where,
    include: taskInclude,
    orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
  });

  return NextResponse.json(tasks);
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = createSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid input" },
        { status: 400 }
      );
    }

    const listOrgId = await getOrgIdFromList(parsed.data.listId);
    if (!listOrgId || listOrgId !== parsed.data.orgId) {
      return NextResponse.json({ error: "List not found" }, { status: 404 });
    }

    const access = await requireOrgMembership(parsed.data.orgId, "create");
    if ("error" in access) return access.error;

    const created = await work.createTask({
      organizationId: parsed.data.orgId,
      actorId: access.session.user.id,
      listId: parsed.data.listId,
      title: parsed.data.title,
      description: parsed.data.description,
      priority: parsed.data.priority,
      statusId: parsed.data.statusId,
      dueDate: parsed.data.dueDate,
      startDate: parsed.data.startDate,
      assigneeIds: parsed.data.assigneeIds,
      parentId: parsed.data.parentId,
      tags: parsed.data.tags,
      source: "app",
    });
    if (!created.ok) {
      return NextResponse.json({ error: created.error.message }, { status: domainErrorStatus(created.error) });
    }

    const task = await prisma.task.findUnique({ where: { id: created.value.id }, include: taskInclude });
    if (!task) return NextResponse.json({ error: "Could not create task" }, { status: 500 });

    if (created.value.assigneeIds.length) {
      await notifyTaskUsers({
        userIds: created.value.assigneeIds,
        actorId: access.session.user.id,
        orgId: parsed.data.orgId,
        taskId: task.id,
        type: NotificationType.ASSIGNED,
        title: "Task assigned",
        body: `${access.session.user.name || "Someone"} assigned you "${task.title}"`,
      });
    }

    return NextResponse.json(task, { status: 201 });
  } catch (error) {
    console.error("create task error", error);
    return NextResponse.json({ error: "Could not create task" }, { status: 500 });
  }
}
