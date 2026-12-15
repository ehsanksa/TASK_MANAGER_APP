import { requireOrgAccess } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { activeOrgTaskWhere } from "@/lib/org-tasks";
import { MyTasksBoard, type MyTaskItem } from "@/components/tasks/my-tasks-board";

const listInclude = {
  statuses: { orderBy: { sortOrder: "asc" as const } },
  folder: { include: { space: { include: { workspace: true } } } },
  space: { include: { workspace: true } },
};

export default async function MyTasksPage({
  params,
  searchParams,
}: {
  params: Promise<{ orgId: string }>;
  searchParams: Promise<{ tab?: string; group?: string }>;
}) {
  const { orgId } = await params;
  const { tab = "assigned", group } = await searchParams;
  const { session } = await requireOrgAccess(orgId);
  const userId = session.user.id;
  const orgTasks = activeOrgTaskWhere(orgId);

  let tasks;
  if (tab === "following") {
    const followed = await prisma.favorite.findMany({
      where: { userId, targetType: "task" },
      select: { targetId: true },
    });
    tasks = followed.length
      ? await prisma.task.findMany({
          where: { ...orgTasks, id: { in: followed.map((item) => item.targetId) }, parentId: null },
          include: { status: true, list: { include: listInclude } },
          orderBy: [{ dueDate: "asc" }, { createdAt: "desc" }],
        })
      : [];
  } else {
    const where =
      tab === "created"
        ? { ...orgTasks, creatorId: userId, parentId: null, completedAt: null }
        : tab === "delegated"
          ? {
              ...orgTasks,
              creatorId: userId,
              parentId: null,
              completedAt: null,
              assignees: { some: { userId: { not: userId } } },
            }
          : tab === "personal"
            ? {
                ...orgTasks,
                creatorId: userId,
                parentId: null,
                completedAt: null,
                NOT: { assignees: { some: { userId: { not: userId } } } },
              }
            : tab === "completed"
              ? {
                  ...orgTasks,
                  parentId: null,
                  completedAt: { not: null },
                  assignees: { some: { userId } },
                }
              : {
                  ...orgTasks,
                  parentId: null,
                  completedAt: null,
                  assignees: { some: { userId } },
                };

    tasks = await prisma.task.findMany({
      where,
      include: { status: true, list: { include: listInclude } },
      orderBy: [{ dueDate: "asc" }, { createdAt: "desc" }],
    });
  }

  const items: MyTaskItem[] = tasks.map((task) => ({
    id: task.id,
    title: task.title,
    priority: task.priority,
    dueDate: task.dueDate ? task.dueDate.toISOString() : null,
    completedAt: task.completedAt ? task.completedAt.toISOString() : null,
    listName: task.list.name,
    location: task.list.folder?.space?.workspace?.name || task.list.space?.workspace?.name || task.list.name,
    status: task.status ? { id: task.status.id, name: task.status.name, color: task.status.color } : null,
    statuses: task.list.statuses.map((status) => ({
      id: status.id,
      name: status.name,
      category: status.category,
    })),
  }));

  return <MyTasksBoard orgId={orgId} tab={tab} group={group} tasks={items} />;
}
