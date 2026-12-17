import { NotificationType, Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { apiError, authorizeApiKey, finish, invalidBody } from "@/lib/api-keys";
import { getOrgIdFromTask } from "@/lib/api-helpers";
import { writeAudit } from "@/lib/audit";
import { notifyTaskUsers } from "@/lib/notify";
import { clampLimit, commentAuthorSelect, slicePage, toPublicComment } from "@/lib/public-resources";

const createSchema = z.object({
  body: z.string().trim().min(1).max(5000),
});

type RouteContext = { params: Promise<{ taskId: string }> };

async function taskInOrg(taskId: string, organizationId: string) {
  const orgId = await getOrgIdFromTask(taskId);
  if (orgId !== organizationId) return null;
  return prisma.task.findUnique({
    where: { id: taskId },
    include: { assignees: { select: { userId: true } } },
  });
}

export async function GET(request: Request, context: RouteContext) {
  const access = await authorizeApiKey(request, "comments:read");
  if ("error" in access) return access.error;
  const { taskId } = await context.params;
  const task = await taskInOrg(taskId, access.key.organizationId);
  if (!task) return finish(access, request, 404, apiError("Task not found", "not_found"));

  const { searchParams } = new URL(request.url);
  const limit = clampLimit(searchParams.get("limit"));
  const cursor = searchParams.get("cursor");
  const where: Prisma.CommentWhereInput = { taskId };

  if (cursor) {
    const current = await prisma.comment.findFirst({
      where: { id: cursor, taskId },
      select: { id: true, createdAt: true },
    });
    if (!current) return finish(access, request, 400, apiError("Invalid cursor", "bad_request"));
    where.AND = [
      {
        OR: [
          { createdAt: { lt: current.createdAt } },
          { createdAt: current.createdAt, id: { lt: current.id } },
        ],
      },
    ];
  }

  const rows = await prisma.comment.findMany({
    where,
    include: { author: { select: commentAuthorSelect } },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: limit + 1,
  });
  const { page, nextCursor } = slicePage(rows, limit);
  return finish(access, request, 200, {
    comments: page.map(toPublicComment),
    nextCursor,
  });
}

export async function POST(request: Request, context: RouteContext) {
  const access = await authorizeApiKey(request, "comments:write");
  if ("error" in access) return access.error;
  const { taskId } = await context.params;
  const task = await taskInOrg(taskId, access.key.organizationId);
  if (!task) return finish(access, request, 404, apiError("Task not found", "not_found"));

  const body = await request.json().catch(() => null);
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return finish(access, request, 400, invalidBody(parsed.error));
  }

  const comment = await prisma.$transaction(async (tx) => {
    const created = await tx.comment.create({
      data: {
        taskId,
        authorId: access.key.createdById,
        body: parsed.data.body,
      },
      include: { author: { select: commentAuthorSelect } },
    });
    await tx.activity.create({
      data: {
        taskId,
        orgId: access.key.organizationId,
        actorId: access.key.createdById,
        action: "commented",
        details: JSON.stringify({ commentId: created.id, via: "api" }),
      },
    });
    return created;
  });

  await writeAudit({
    organizationId: access.key.organizationId,
    actorId: access.key.createdById,
    action: "comment.created",
    targetType: "comment",
    targetId: comment.id,
    metadata: { apiKeyId: access.key.id, taskId },
  });

  const actor = await prisma.user.findUnique({
    where: { id: access.key.createdById },
    select: { name: true },
  });
  const actorName = actor?.name || "Someone";
  const mentioned = new Set<string>();
  const emails = [...parsed.data.body.matchAll(/@([^\s@]+@[^\s@]+\.[^\s@]+)/g)].map((match) => match[1].toLowerCase());
  if (emails.length) {
    const members = await prisma.membership.findMany({
      where: { organizationId: access.key.organizationId, user: { email: { in: emails } } },
      select: { userId: true },
    });
    for (const member of members) {
      if (member.userId !== access.key.createdById) mentioned.add(member.userId);
    }
  }

  await notifyTaskUsers({
    userIds: [...mentioned],
    actorId: access.key.createdById,
    orgId: access.key.organizationId,
    taskId,
    type: NotificationType.MENTION,
    title: "You were mentioned",
    body: `${actorName} mentioned you on "${task.title}"`,
  });

  const commentRecipients = new Set(
    task.assignees.map((assignee) => assignee.userId).filter((id) => id !== access.key.createdById)
  );
  if (task.creatorId !== access.key.createdById) commentRecipients.add(task.creatorId);
  for (const id of mentioned) commentRecipients.delete(id);

  await notifyTaskUsers({
    userIds: [...commentRecipients],
    actorId: access.key.createdById,
    orgId: access.key.organizationId,
    taskId,
    type: NotificationType.COMMENT,
    title: "New comment",
    body: `${actorName} commented on "${task.title}"`,
  });

  return finish(access, request, 201, { comment: toPublicComment(comment) });
}
