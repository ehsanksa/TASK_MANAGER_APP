import { NextResponse } from "next/server";
import { NotificationType, Priority } from "@prisma/client";
import { z } from "zod";
import { work } from "@/infrastructure/composition/work";
import { domainErrorStatus } from "@/interfaces/http/domain-error";
import { prisma } from "@/lib/prisma";
import { taskInclude } from "@/lib/hierarchy";
import { getOrgIdFromTask, requireOrgMembership } from "@/lib/api-helpers";
import { notifyTaskUsers } from "@/lib/notify";

const patchSchema = z.object({
  orgId: z.string().optional(),
  title: z.string().trim().min(1).max(500).optional(),
  description: z.string().nullable().optional(),
  priority: z.nativeEnum(Priority).optional(),
  statusId: z.string().nullable().optional(),
  dueDate: z.string().nullable().optional(),
  startDate: z.string().nullable().optional(),
  progress: z.number().int().min(0).max(100).optional(),
  tags: z.array(z.string()).optional(),
  estimateMin: z.number().int().min(0).max(100000).nullable().optional(),
  assigneeIds: z.array(z.string()).optional(),
  archived: z.boolean().optional(),
  listId: z.string().optional(),
  sortOrder: z.number().int().optional(),
});

type RouteContext = { params: Promise<{ taskId: string }> };

export async function GET(_request: Request, context: RouteContext) {
  const { taskId } = await context.params;
  const orgId = await getOrgIdFromTask(taskId);
  if (!orgId) return NextResponse.json({ error: "Task not found" }, { status: 404 });

  const access = await requireOrgMembership(orgId, "view");
  if ("error" in access) return access.error;

  const task = await prisma.task.findUnique({
    where: { id: taskId },
    include: taskInclude,
  });
  if (!task) return NextResponse.json({ error: "Task not found" }, { status: 404 });

  return NextResponse.json(task);
}

export async function PATCH(request: Request, context: RouteContext) {
  const { taskId } = await context.params;

  try {
    const orgId = await getOrgIdFromTask(taskId);
    if (!orgId) return NextResponse.json({ error: "Task not found" }, { status: 404 });

    const body = await request.json();
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid input" },
        { status: 400 }
      );
    }

    if (parsed.data.orgId && parsed.data.orgId !== orgId) {
      return NextResponse.json({ error: "Organization mismatch" }, { status: 400 });
    }

    const access = await requireOrgMembership(orgId, "edit");
    if ("error" in access) return access.error;

    const updated = await work.updateTask({
      taskId,
      organizationId: orgId,
      actorId: access.session.user.id,
      source: "app",
      patch: parsed.data,
      activitySnapshot: parsed.data,
    });
    if (!updated.ok) {
      return NextResponse.json({ error: updated.error.message }, { status: domainErrorStatus(updated.error) });
    }

    const task = await prisma.task.findUnique({ where: { id: taskId }, include: taskInclude });
    if (!task) return NextResponse.json({ error: "Task not found" }, { status: 404 });

    const actorName = access.session.user.name || "Someone";
    if (updated.value.addedAssigneeIds.length) {
      await notifyTaskUsers({
        userIds: updated.value.addedAssigneeIds,
        actorId: access.session.user.id,
        orgId,
        taskId,
        type: NotificationType.ASSIGNED,
        title: "Task assigned",
        body: `${actorName} assigned you "${task.title}"`,
      });
    }

    if (updated.value.statusChanged) {
      const recipients = task.assignees.map((assignee) => assignee.user.id);
      if (task.creatorId) recipients.push(task.creator.id);
      await notifyTaskUsers({
        userIds: recipients,
        actorId: access.session.user.id,
        orgId,
        taskId,
        type: NotificationType.STATUS_CHANGE,
        title: "Status changed",
        body: `${actorName} moved "${task.title}" to ${task.status?.name || "a new status"}`,
      });
    }

    if (updated.value.dueSoon) {
      await notifyTaskUsers({
        userIds: task.assignees.map((assignee) => assignee.user.id),
        actorId: access.session.user.id,
        orgId,
        taskId,
        type: NotificationType.DUE_SOON,
        title: "Due soon",
        body: `"${task.title}" is due within 24 hours`,
      });
    }

    return NextResponse.json(task);
  } catch (error) {
    console.error("update task error", error);
    return NextResponse.json({ error: "Could not update task" }, { status: 500 });
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  const { taskId } = await context.params;
  const orgId = await getOrgIdFromTask(taskId);
  if (!orgId) return NextResponse.json({ error: "Task not found" }, { status: 404 });

  const access = await requireOrgMembership(orgId, "delete");
  if ("error" in access) return access.error;

  await prisma.task.delete({ where: { id: taskId } });
  return NextResponse.json({ ok: true });
}
