import { NotificationType, Priority, Prisma } from "@prisma/client";
import { z } from "zod";
import { work } from "@/infrastructure/composition/work";
import { domainErrorApiCode, domainErrorStatus } from "@/interfaces/http/domain-error";
import { prisma } from "@/lib/prisma";
import { apiError, authorizeApiKey, finish, invalidBody } from "@/lib/api-keys";
import { getOrgIdFromList } from "@/lib/api-helpers";
import { writeAudit } from "@/lib/audit";
import { notifyTaskUsers } from "@/lib/notify";
import { activeOrgTaskWhere } from "@/lib/org-tasks";
import { publicTaskInclude, toPublicTask } from "@/lib/public-task";

const isoDate = z.string().refine((value) => !Number.isNaN(Date.parse(value)), "Invalid date");

const createSchema = z.object({
  listId: z.string().min(1),
  title: z.string().trim().min(1).max(500),
  description: z.string().optional().nullable(),
  priority: z.nativeEnum(Priority).optional(),
  statusId: z.string().optional().nullable(),
  dueDate: isoDate.optional().nullable(),
  startDate: isoDate.optional().nullable(),
  assigneeIds: z.array(z.string()).optional(),
});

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
      return finish(access, request, 404, apiError("List not found", "not_found"));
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
    if (!current) return finish(access, request, 400, apiError("Invalid cursor", "bad_request"));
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
  return finish(access, request, 200, {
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
    return finish(access, request, 400, invalidBody(parsed.error));
  }

  const created = await work.createTask({
    organizationId: access.key.organizationId,
    actorId: access.key.createdById,
    listId: parsed.data.listId,
    title: parsed.data.title,
    description: parsed.data.description,
    priority: parsed.data.priority,
    statusId: parsed.data.statusId,
    dueDate: parsed.data.dueDate,
    startDate: parsed.data.startDate,
    assigneeIds: parsed.data.assigneeIds,
    source: "api",
  });
  if (!created.ok) {
    return finish(
      access,
      request,
      domainErrorStatus(created.error),
      apiError(created.error.message, domainErrorApiCode(created.error))
    );
  }

  const task = await prisma.task.findUnique({ where: { id: created.value.id }, include: publicTaskInclude });
  if (!task) return finish(access, request, 500, apiError("Could not create task", "error"));

  await writeAudit({
    organizationId: access.key.organizationId,
    actorId: access.key.createdById,
    action: "task.created",
    targetType: "task",
    targetId: task.id,
    metadata: { apiKeyId: access.key.id, title: task.title },
  });

  if (created.value.assigneeIds.length) {
    const actor = await prisma.user.findUnique({
      where: { id: access.key.createdById },
      select: { name: true },
    });
    await notifyTaskUsers({
      userIds: created.value.assigneeIds,
      actorId: access.key.createdById,
      orgId: access.key.organizationId,
      taskId: task.id,
      type: NotificationType.ASSIGNED,
      title: "Task assigned",
      body: `${actor?.name || "Someone"} assigned you "${task.title}"`,
    });
  }

  return finish(access, request, 201, { task: toPublicTask(task) });
}
