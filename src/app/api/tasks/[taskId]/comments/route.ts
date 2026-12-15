import { NextResponse } from "next/server";
import { NotificationType } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { publicUserSelect } from "@/lib/hierarchy";
import { getOrgIdFromTask, requireOrgMembership } from "@/lib/api-helpers";
import { notifyTaskUsers } from "@/lib/notify";

const createSchema = z.object({
  body: z.string().trim().min(1).max(5000),
  orgId: z.string().optional(),
});

type RouteContext = { params: Promise<{ taskId: string }> };

export async function POST(request: Request, context: RouteContext) {
  const { taskId } = await context.params;

  try {
    const orgId = await getOrgIdFromTask(taskId);
    if (!orgId) return NextResponse.json({ error: "Task not found" }, { status: 404 });

    const body = await request.json();
    const parsed = createSchema.safeParse(body);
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

    const task = await prisma.task.findUnique({
      where: { id: taskId },
      include: { assignees: true },
    });
    if (!task) return NextResponse.json({ error: "Task not found" }, { status: 404 });

    const comment = await prisma.$transaction(async (tx) => {
      const created = await tx.comment.create({
        data: {
          taskId,
          authorId: access.session.user.id,
          body: parsed.data.body,
        },
        include: { author: { select: publicUserSelect } },
      });

      await tx.activity.create({
        data: {
          taskId,
          orgId,
          actorId: access.session.user.id,
          action: "commented",
          details: JSON.stringify({ commentId: created.id }),
        },
      });

      return created;
    });

    const actorName = access.session.user.name || "Someone";
    const mentioned = new Set<string>();
    const emails = [...parsed.data.body.matchAll(/@([^\s@]+@[^\s@]+\.[^\s@]+)/g)].map((match) =>
      match[1].toLowerCase()
    );
    if (emails.length) {
      const members = await prisma.membership.findMany({
        where: { organizationId: orgId, user: { email: { in: emails } } },
        select: { userId: true },
      });
      for (const member of members) {
        if (member.userId !== access.session.user.id) mentioned.add(member.userId);
      }
    }

    await notifyTaskUsers({
      userIds: [...mentioned],
      actorId: access.session.user.id,
      orgId,
      taskId,
      type: NotificationType.MENTION,
      title: "You were mentioned",
      body: `${actorName} mentioned you on "${task.title}"`,
    });

    const commentRecipients = new Set(
      task.assignees.map((assignee) => assignee.userId).filter((id) => id !== access.session.user.id)
    );
    if (task.creatorId !== access.session.user.id) commentRecipients.add(task.creatorId);
    for (const id of mentioned) commentRecipients.delete(id);

    await notifyTaskUsers({
      userIds: [...commentRecipients],
      actorId: access.session.user.id,
      orgId,
      taskId,
      type: NotificationType.COMMENT,
      title: "New comment",
      body: `${actorName} commented on "${task.title}"`,
    });

    return NextResponse.json(comment, { status: 201 });
  } catch (error) {
    console.error("create comment error", error);
    return NextResponse.json({ error: "Could not create comment" }, { status: 500 });
  }
}
