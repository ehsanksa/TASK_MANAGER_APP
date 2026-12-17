import { Priority } from "@prisma/client";
import { z } from "zod";
import { work } from "@/infrastructure/composition/work";
import { domainErrorApiCode, domainErrorStatus } from "@/interfaces/http/domain-error";
import { prisma } from "@/lib/prisma";
import { apiError, authorizeApiKey, finish, invalidBody } from "@/lib/api-keys";
import { getOrgIdFromTask } from "@/lib/api-helpers";
import { writeAudit } from "@/lib/audit";
import { publicTaskInclude, toPublicTask } from "@/lib/public-task";

const isoDate = z.string().refine((value) => !Number.isNaN(Date.parse(value)), "Invalid date");

const patchSchema = z.object({
  title: z.string().trim().min(1).max(500).optional(),
  description: z.string().nullable().optional(),
  priority: z.nativeEnum(Priority).optional(),
  statusId: z.string().nullable().optional(),
  dueDate: isoDate.nullable().optional(),
  startDate: isoDate.nullable().optional(),
  progress: z.number().int().min(0).max(100).optional(),
  estimateMin: z.number().int().min(0).max(100000).nullable().optional(),
  assigneeIds: z.array(z.string()).optional(),
  archived: z.boolean().optional(),
});

type RouteContext = { params: Promise<{ taskId: string }> };

export async function GET(request: Request, context: RouteContext) {
  const access = await authorizeApiKey(request, "tasks:read");
  if ("error" in access) return access.error;
  const { taskId } = await context.params;
  const orgId = await getOrgIdFromTask(taskId);
  if (orgId !== access.key.organizationId) {
    return finish(access, request, 404, apiError("Task not found", "not_found"));
  }
  const task = await prisma.task.findUnique({ where: { id: taskId }, include: publicTaskInclude });
  if (!task) return finish(access, request, 404, apiError("Task not found", "not_found"));
  return finish(access, request, 200, { task: toPublicTask(task) });
}

export async function PATCH(request: Request, context: RouteContext) {
  const access = await authorizeApiKey(request, "tasks:write");
  if ("error" in access) return access.error;
  const { taskId } = await context.params;
  const orgId = await getOrgIdFromTask(taskId);
  if (orgId !== access.key.organizationId) {
    return finish(access, request, 404, apiError("Task not found", "not_found"));
  }

  const body = await request.json().catch(() => null);
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return finish(access, request, 400, invalidBody(parsed.error));
  }

  const updated = await work.updateTask({
    taskId,
    organizationId: orgId,
    actorId: access.key.createdById,
    source: "api",
    patch: parsed.data,
    activitySnapshot: parsed.data,
  });
  if (!updated.ok) {
    return finish(
      access,
      request,
      domainErrorStatus(updated.error),
      apiError(updated.error.message, domainErrorApiCode(updated.error))
    );
  }

  const task = await prisma.task.findUnique({ where: { id: taskId }, include: publicTaskInclude });
  if (!task) return finish(access, request, 404, apiError("Task not found", "not_found"));

  await writeAudit({
    organizationId: orgId,
    actorId: access.key.createdById,
    action: "task.updated",
    targetType: "task",
    targetId: task.id,
    metadata: { apiKeyId: access.key.id, fields: Object.keys(parsed.data) },
  });

  return finish(access, request, 200, { task: toPublicTask(task) });
}

export async function DELETE(request: Request, context: RouteContext) {
  const access = await authorizeApiKey(request, "tasks:write");
  if ("error" in access) return access.error;
  const { taskId } = await context.params;
  const orgId = await getOrgIdFromTask(taskId);
  if (orgId !== access.key.organizationId) {
    return finish(access, request, 404, apiError("Task not found", "not_found"));
  }

  const existing = await prisma.task.findUnique({ where: { id: taskId }, select: { id: true, title: true } });
  if (!existing) return finish(access, request, 404, apiError("Task not found", "not_found"));

  const child = await prisma.task.findFirst({ where: { parentId: taskId }, select: { id: true } });
  if (child) {
    return finish(access, request, 409, apiError("Delete subtasks before deleting this task", "conflict"));
  }

  await prisma.task.delete({ where: { id: taskId } });
  await writeAudit({
    organizationId: orgId,
    actorId: access.key.createdById,
    action: "task.deleted",
    targetType: "task",
    targetId: taskId,
    metadata: { apiKeyId: access.key.id, title: existing.title },
  });

  return finish(access, request, 200, { deleted: true });
}
