import { NextResponse } from "next/server";
import { Priority } from "@prisma/client";
import { parseInstant } from "@/domain/shared/instant";
import { completionTimestamp } from "@/domain/work/status";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { publicUserSelect } from "@/lib/hierarchy";
import { getOrgIdFromTask, requireOrgMembership } from "@/lib/api-helpers";
import { assigneesBelongToOrg } from "@/lib/org-members";

const bulkSchema = z.object({
  orgId: z.string().min(1),
  ids: z.array(z.string()).min(1),
  statusId: z.string().optional().nullable(),
  assigneeIds: z.array(z.string()).optional(),
  priority: z.nativeEnum(Priority).optional(),
  dueDate: z.string().optional().nullable(),
});

export async function PATCH(request: Request) {
  try {
    const body = await request.json();
    const parsed = bulkSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid input" },
        { status: 400 }
      );
    }

    const access = await requireOrgMembership(parsed.data.orgId, "edit");
    if ("error" in access) return access.error;

    if (parsed.data.assigneeIds && !(await assigneesBelongToOrg(parsed.data.orgId, parsed.data.assigneeIds))) {
      return NextResponse.json({ error: "Assignees must be members of this organization" }, { status: 400 });
    }

    const tasks = await prisma.task.findMany({
      where: { id: { in: parsed.data.ids } },
      select: { id: true, listId: true },
    });

    if (tasks.length !== parsed.data.ids.length) {
      return NextResponse.json({ error: "One or more tasks were not found" }, { status: 404 });
    }

    for (const task of tasks) {
      const orgId = await getOrgIdFromTask(task.id);
      if (orgId !== parsed.data.orgId) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
    }

    let completedAt: Date | null | undefined;
    if (parsed.data.statusId) {
      const status = await prisma.status.findUnique({ where: { id: parsed.data.statusId } });
      if (!status || tasks.some((task) => task.listId !== status.listId)) {
        return NextResponse.json({ error: "Invalid status for list" }, { status: 400 });
      }
      completedAt = completionTimestamp(status.category, new Date());
    } else if (parsed.data.statusId === null) {
      completedAt = null;
    }

    let dueDate: Date | null | undefined;
    if (parsed.data.dueDate === null || parsed.data.dueDate === "") dueDate = null;
    else if (parsed.data.dueDate !== undefined) {
      const parsedDate = parseInstant(parsed.data.dueDate);
      if (!parsedDate) return NextResponse.json({ error: "Invalid date" }, { status: 400 });
      dueDate = parsedDate;
    }

    await prisma.$transaction(async (tx) => {
      for (const taskId of parsed.data.ids) {
        const data: Record<string, unknown> = {};
        if (parsed.data.statusId !== undefined) {
          data.statusId = parsed.data.statusId;
          if (completedAt !== undefined) data.completedAt = completedAt;
        }
        if (parsed.data.priority !== undefined) data.priority = parsed.data.priority;
        if (dueDate !== undefined) data.dueDate = dueDate;

        if (Object.keys(data).length) {
          await tx.task.update({ where: { id: taskId }, data });
        }

        if (parsed.data.assigneeIds) {
          await tx.taskAssignee.deleteMany({ where: { taskId } });
          if (parsed.data.assigneeIds.length) {
            await tx.taskAssignee.createMany({
              data: parsed.data.assigneeIds.map((userId) => ({ taskId, userId })),
            });
          }
        }

        await tx.activity.create({
          data: {
            taskId,
            orgId: parsed.data.orgId,
            actorId: access.session.user.id,
            action: "bulk_updated",
            details: JSON.stringify({
              statusId: parsed.data.statusId,
              assigneeIds: parsed.data.assigneeIds,
              priority: parsed.data.priority,
              dueDate: parsed.data.dueDate,
            }),
          },
        });
      }
    });

    const updated = await prisma.task.findMany({
      where: { id: { in: parsed.data.ids } },
      include: {
        status: true,
        assignees: { include: { user: { select: publicUserSelect } } },
      },
    });

    return NextResponse.json(updated);
  } catch (error) {
    console.error("bulk update tasks error", error);
    return NextResponse.json({ error: "Could not update tasks" }, { status: 500 });
  }
}
