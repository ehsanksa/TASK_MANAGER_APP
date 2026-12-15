import { NextResponse } from "next/server";
import { NotificationType, Priority, StatusCategory } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { taskInclude } from "@/lib/hierarchy";
import { getOrgIdFromList, getOrgIdFromTask, requireOrgMembership } from "@/lib/api-helpers";
import { notifyTaskUsers } from "@/lib/notify";
import { assigneesBelongToOrg } from "@/lib/org-members";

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
    const existing = await prisma.task.findUnique({
      where: { id: taskId },
      include: {
        status: true,
        assignees: true,
      },
    });
    if (!existing) return NextResponse.json({ error: "Task not found" }, { status: 404 });

    const orgId = (await getOrgIdFromTask(taskId))!;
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

    if (parsed.data.assigneeIds && !(await assigneesBelongToOrg(orgId, parsed.data.assigneeIds))) {
      return NextResponse.json({ error: "Assignees must be members of this organization" }, { status: 400 });
    }

    const changes: string[] = [];
    const data: Record<string, unknown> = {};

    if (parsed.data.title !== undefined && parsed.data.title !== existing.title) {
      data.title = parsed.data.title;
      changes.push("title");
    }
    if (parsed.data.description !== undefined) {
      data.description = parsed.data.description;
      changes.push("description");
    }
    if (parsed.data.priority !== undefined && parsed.data.priority !== existing.priority) {
      data.priority = parsed.data.priority;
      changes.push("priority");
    }
    if (parsed.data.dueDate !== undefined) {
      data.dueDate = parsed.data.dueDate ? new Date(parsed.data.dueDate) : null;
      changes.push("dueDate");
    }
    if (parsed.data.startDate !== undefined) {
      data.startDate = parsed.data.startDate ? new Date(parsed.data.startDate) : null;
      changes.push("startDate");
    }
    if (parsed.data.progress !== undefined) {
      data.progress = parsed.data.progress;
      changes.push("progress");
    }
    if (parsed.data.tags !== undefined) {
      data.tags = JSON.stringify(parsed.data.tags);
      changes.push("tags");
    }
    if (parsed.data.estimateMin !== undefined && parsed.data.estimateMin !== existing.estimateMin) {
      data.estimateMin = parsed.data.estimateMin;
      changes.push("estimate");
    }
    if (parsed.data.archived !== undefined) {
      data.archived = parsed.data.archived;
      changes.push("archived");
    }
    const targetListId = parsed.data.listId ?? existing.listId;
    if (parsed.data.listId !== undefined) {
      const destinationOrgId = await getOrgIdFromList(parsed.data.listId);
      if (!destinationOrgId) {
        return NextResponse.json({ error: "Destination list not found" }, { status: 404 });
      }
      if (destinationOrgId !== orgId) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
      data.listId = parsed.data.listId;
      changes.push("list");
    }
    if (parsed.data.sortOrder !== undefined) {
      data.sortOrder = parsed.data.sortOrder;
    }

    if (parsed.data.statusId !== undefined && parsed.data.statusId !== existing.statusId) {
      if (parsed.data.statusId) {
        const status = await prisma.status.findUnique({ where: { id: parsed.data.statusId } });
        if (!status || status.listId !== targetListId) {
          return NextResponse.json({ error: "Invalid status for list" }, { status: 400 });
        }
        data.statusId = parsed.data.statusId;
        changes.push("status");
        if (status.category === StatusCategory.DONE || status.category === StatusCategory.CLOSED) {
          data.completedAt = new Date();
        } else {
          data.completedAt = null;
        }
      } else {
        data.statusId = null;
        data.completedAt = null;
        changes.push("status");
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
        changes.push("assignees");
      }

      const updated = await tx.task.update({
        where: { id: taskId },
        data,
        include: taskInclude,
      });

      if (changes.length) {
        await tx.activity.create({
          data: {
            taskId,
            orgId,
            actorId: access.session.user.id,
            action: "updated",
            details: JSON.stringify({ changes, ...parsed.data }),
          },
        });
      }

      return updated;
    });

    const actorName = access.session.user.name || "Someone";
    if (parsed.data.assigneeIds) {
      const previous = new Set(existing.assignees.map((assignee) => assignee.userId));
      const added = parsed.data.assigneeIds.filter((id) => !previous.has(id));
      await notifyTaskUsers({
        userIds: added,
        actorId: access.session.user.id,
        orgId,
        taskId,
        type: NotificationType.ASSIGNED,
        title: "Task assigned",
        body: `${actorName} assigned you "${task.title}"`,
      });
    }

    if (changes.includes("status")) {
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

    if (parsed.data.dueDate && task.dueDate) {
      const due = new Date(task.dueDate);
      const hours = (due.getTime() - Date.now()) / 36e5;
      if (hours > 0 && hours <= 24) {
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
