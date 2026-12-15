import { NextResponse } from "next/server";
import { NotificationType, Priority, Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { taskInclude } from "@/lib/hierarchy";
import { getOrgIdFromList, requireOrgMembership } from "@/lib/api-helpers";
import { notifyTaskUsers } from "@/lib/notify";
import { assigneesBelongToOrg } from "@/lib/org-members";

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

    if (parsed.data.assigneeIds?.length && !(await assigneesBelongToOrg(parsed.data.orgId, parsed.data.assigneeIds))) {
      return NextResponse.json({ error: "Assignees must be members of this organization" }, { status: 400 });
    }

    let statusId = parsed.data.statusId || null;
    if (!statusId) {
      const defaultStatus = await prisma.status.findFirst({
        where: { listId: parsed.data.listId },
        orderBy: { sortOrder: "asc" },
      });
      statusId = defaultStatus?.id ?? null;
    }

    const maxSort = await prisma.task.aggregate({
      where: { listId: parsed.data.listId, parentId: parsed.data.parentId || null },
      _max: { sortOrder: true },
    });

    const task = await prisma.task.create({
      data: {
        listId: parsed.data.listId,
        title: parsed.data.title,
        description: parsed.data.description || null,
        priority: parsed.data.priority || Priority.NORMAL,
        statusId,
        parentId: parsed.data.parentId || null,
        dueDate: parsed.data.dueDate ? new Date(parsed.data.dueDate) : null,
        startDate: parsed.data.startDate ? new Date(parsed.data.startDate) : null,
        tags: JSON.stringify(parsed.data.tags || []),
        sortOrder: (maxSort._max.sortOrder ?? -1) + 1,
        creatorId: access.session.user.id,
        assignees: parsed.data.assigneeIds?.length
          ? {
              create: parsed.data.assigneeIds.map((userId) => ({ userId })),
            }
          : undefined,
        activities: {
          create: {
            actorId: access.session.user.id,
            orgId: parsed.data.orgId,
            action: "created",
            details: JSON.stringify({ title: parsed.data.title }),
          },
        },
      },
      include: taskInclude,
    });

    if (parsed.data.assigneeIds?.length) {
      await notifyTaskUsers({
        userIds: parsed.data.assigneeIds,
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
