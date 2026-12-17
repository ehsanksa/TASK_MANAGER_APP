import { Priority, StatusCategory } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { apiError, authorizeApiKey, finish, invalidBody } from "@/lib/api-keys";
import { getOrgIdFromTask } from "@/lib/api-helpers";
import { writeAudit } from "@/lib/audit";
import { assigneesBelongToOrg } from "@/lib/org-members";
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

  const existing = await prisma.task.findUnique({ where: { id: taskId } });
  if (!existing) return finish(access, request, 404, apiError("Task not found", "not_found"));

  if (parsed.data.assigneeIds && !(await assigneesBelongToOrg(orgId, parsed.data.assigneeIds))) {
    return finish(access, request, 400, apiError("Assignees must be members of this organization", "bad_request"));
  }

  const data: {
    title?: string;
    description?: string | null;
    priority?: Priority;
    statusId?: string | null;
    dueDate?: Date | null;
    startDate?: Date | null;
    progress?: number;
    estimateMin?: number | null;
    archived?: boolean;
    completedAt?: Date | null;
  } = {};

  if (parsed.data.title !== undefined) data.title = parsed.data.title;
  if (parsed.data.description !== undefined) data.description = parsed.data.description;
  if (parsed.data.priority !== undefined) data.priority = parsed.data.priority;
  if (parsed.data.dueDate !== undefined) data.dueDate = parsed.data.dueDate ? new Date(parsed.data.dueDate) : null;
  if (parsed.data.startDate !== undefined) data.startDate = parsed.data.startDate ? new Date(parsed.data.startDate) : null;
  if (parsed.data.progress !== undefined) data.progress = parsed.data.progress;
  if (parsed.data.estimateMin !== undefined) data.estimateMin = parsed.data.estimateMin;
  if (parsed.data.archived !== undefined) data.archived = parsed.data.archived;

  if (parsed.data.statusId !== undefined) {
    if (parsed.data.statusId) {
      const status = await prisma.status.findUnique({ where: { id: parsed.data.statusId } });
      if (!status || status.listId !== existing.listId) {
        return finish(access, request, 400, apiError("Invalid status for list", "bad_request"));
      }
      data.statusId = parsed.data.statusId;
      data.completedAt =
        status.category === StatusCategory.DONE || status.category === StatusCategory.CLOSED ? new Date() : null;
    } else {
      data.statusId = null;
      data.completedAt = null;
    }
  }

  const task = await prisma.$transaction(async (tx) => {
    if (parsed.data.assigneeIds) {
      await tx.taskAssignee.deleteMany({ where: { taskId } });
      if (parsed.data.assigneeIds.length) {
        await tx.taskAssignee.createMany({
          data: parsed.data.assigneeIds.map((userId) => ({ taskId, userId })),
        });
      }
    }
    const updated = await tx.task.update({
      where: { id: taskId },
      data,
      include: publicTaskInclude,
    });
    await tx.activity.create({
      data: {
        taskId,
        orgId,
        actorId: access.key.createdById,
        action: "updated",
        details: JSON.stringify({ via: "api", fields: Object.keys(parsed.data) }),
      },
    });
    return updated;
  });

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
