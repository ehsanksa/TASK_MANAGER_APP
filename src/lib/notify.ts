import { NotificationType } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { allowsInApp } from "@/lib/notification-prefs";

type Notice = {
  userId: string;
  orgId: string;
  type: NotificationType;
  title: string;
  body?: string | null;
  link?: string | null;
};

export async function createNotifications(items: Notice[]) {
  const unique = items.filter((item) => item.userId);
  if (!unique.length) return;

  const users = await prisma.user.findMany({
    where: { id: { in: [...new Set(unique.map((item) => item.userId))] } },
    select: { id: true, notificationPrefs: true },
  });
  const prefs = new Map(users.map((user) => [user.id, user.notificationPrefs]));
  const data = unique.filter((item) => allowsInApp(prefs.get(item.userId), item.type));
  if (!data.length) return;

  await prisma.notification.createMany({
    data: data.map((item) => ({
      userId: item.userId,
      orgId: item.orgId,
      type: item.type,
      title: item.title,
      body: item.body ?? null,
      link: item.link ?? null,
    })),
  });
}

export async function notifyTaskUsers(options: {
  userIds: string[];
  actorId: string;
  orgId: string;
  taskId: string;
  type: NotificationType;
  title: string;
  body: string;
}) {
  const userIds = [...new Set(options.userIds.filter((id) => id && id !== options.actorId))];
  await createNotifications(
    userIds.map((userId) => ({
      userId,
      orgId: options.orgId,
      type: options.type,
      title: options.title,
      body: options.body,
      link: `/app/${options.orgId}/tasks/${options.taskId}`,
    }))
  );
}
