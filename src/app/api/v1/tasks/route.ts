import { NextResponse } from "next/server";
import { NotificationType, Priority, Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { authorizeApiKey, recordApiRequest } from "@/lib/api-keys";
import { getOrgIdFromList } from "@/lib/api-helpers";
import { writeAudit } from "@/lib/audit";
import { notifyTaskUsers } from "@/lib/notify";
import { activeOrgTaskWhere } from "@/lib/org-tasks";
import { assigneesBelongToOrg } from "@/lib/org-members";
import { publicTaskInclude, toPublicTask } from "@/lib/public-task";

const createSchema = z.object({
  listId: z.string().min(1),
  title: z.string().trim().min(1).max(500),
  description: z.string().optional().nullable(),
  priority: z.nativeEnum(Priority).optional(),
  statusId: z.string().optional().nullable(),
  dueDate: z.string().optional().nullable(),
  startDate: z.string().optional().nullable(),
  assigneeIds: z.array(z.string()).optional(),
});

async function reply(apiKeyId: string, request: Request, status: number, body: unknown) {
  await recordApiRequest(apiKeyId, request, status);
  return NextResponse.json(body, { status });
}

export async function GET(request: Request) {
  const access = await authorizeApiKey(request, "tasks:read");
  if ("error" in access) return access.error;

  const { searchParams } = new URL(request.url);
  const listId = searchParams.get("listId");
  const limit = Math.min(100, Math.max(1, Number(searchParams.get("limit") ?? 50) || 50));
  const cursor = searchParams.get("cursor");

  if (listId) {
    const listOrgId = await getOrgIdFromList(listId);
    if (listOrgId !== access.key.organizationId) {
      return reply(access.key.id, request, 404, { error: "List not found" });
    }
  }

  const where: Prisma.TaskWhereInput = {
    ...activeOrgTaskWhere(access.key.organizationId),
    ...(listId ? { listId } : {}),
  };

  if (cursor) {
    const current = await prisma.task.findFirst({
      where: { id: cursor, ...activeOrgTaskWhere(access.key.organizationId) },
      select: { id: true, updatedAt: true },
    });
    if (!current) return reply(access.key.id, request, 400, { error: "Invalid cursor" });
    where.AND = [
      {
        OR: [
          { updatedAt: { lt: current.updatedAt } },
          { updatedAt: current.updatedAt, id: { lt: current.id } },
        ],
      },
    ];
  }

  const rows = await prisma.task.findMany({
    where,
    include: publicTaskInclude,
    orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
    take: limit + 1,
  });
  const page = rows.slice(0, limit);
  const nextCursor = rows.length > limit ? page[page.length - 1]?.id ?? null : null;
  return reply(access.key.id, request, 200, {
    tasks: page.map(toPublicTask),
    nextCursor,
  });
}

export async function POST(request: Request) {
  const access = await authorizeApiKey(request, "tasks:write");
  if ("error" in access) return access.error;

  const body = await request.json().catch(() => null);
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return reply(access.key.id, request, 400, {
      error: parsed.error.issues[0]?.message || "Invalid input",
    });
  }

  const listOrgId = await getOrgIdFromList(parsed.data.listId);
  if (listOrgId !== access.key.organizationId) {
    return reply(access.key.id, request, 404, { error: "List not found" });
  }

  const assigneeIds = parsed.data.assigneeIds ?? [];
  if (!(await assigneesBelongToOrg(access.key.organizationId, assigneeIds))) {
    return reply(access.key.id, request, 400, { error: "Assignees must be members of this organization" });
  }

  let statusId = parsed.data.statusId ?? null;
  if (statusId) {
    const status = await prisma.status.findUnique({ where: { id: statusId } });
    if (!status || status.listId !== parsed.data.listId) {
      return reply(access.key.id, request, 400, { error: "Invalid status for list" });
    }
  } else {
    const defaultStatus = await prisma.status.findFirst({
      where: { listId: parsed.data.listId },
      orderBy: { sortOrder: "asc" },
    });
    statusId = defaultStatus?.id ?? null;
  }

  const maxSort = await prisma.task.aggregate({
    where: { listId: parsed.data.listId, parentId: null },
    _max: { sortOrder: true },
  });

  const task = await prisma.task.create({
    data: {
      listId: parsed.data.listId,
      title: parsed.data.title,
      description: parsed.data.description || null,
      priority: parsed.data.priority || Priority.NORMAL,
      statusId,
      dueDate: parsed.data.dueDate ? new Date(parsed.data.dueDate) : null,
      startDate: parsed.data.startDate ? new Date(parsed.data.startDate) : null,
      sortOrder: (maxSort._max.sortOrder ?? -1) + 1,
      creatorId: access.key.createdById,
      assignees: assigneeIds.length ? { create: assigneeIds.map((userId) => ({ userId })) } : undefined,
      activities: {
        create: {
          actorId: access.key.createdById,
          orgId: access.key.organizationId,
          action: "created",
          details: JSON.stringify({ title: parsed.data.title, via: "api" }),
        },
      },
    },
    include: publicTaskInclude,
  });

  await writeAudit({
    organizationId: access.key.organizationId,
    actorId: access.key.createdById,
    action: "task.created",
    targetType: "task",
    targetId: task.id,
    metadata: { apiKeyId: access.key.id, title: task.title },
  });

  if (assigneeIds.length) {
    const actor = await prisma.user.findUnique({
      where: { id: access.key.createdById },
      select: { name: true },
    });
    await notifyTaskUsers({
      userIds: assigneeIds,
      actorId: access.key.createdById,
      orgId: access.key.organizationId,
      taskId: task.id,
      type: NotificationType.ASSIGNED,
      title: "Task assigned",
      body: `${actor?.name || "Someone"} assigned you "${task.title}"`,
    });
  }

  return reply(access.key.id, request, 201, { task: toPublicTask(task) });
}
