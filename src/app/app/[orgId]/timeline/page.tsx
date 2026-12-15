import { requireOrgAccess } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { can } from "@/lib/permissions";
import { activeOrgTaskWhere } from "@/lib/org-tasks";
import { ScheduleBoard, type ScheduleTask } from "@/components/timeline/schedule-board";

export default async function TimelinePage({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params;
  const { session, role } = await requireOrgAccess(orgId);

  const tasks = await prisma.task.findMany({
    where: activeOrgTaskWhere(orgId),
    select: {
      id: true,
      title: true,
      priority: true,
      startDate: true,
      dueDate: true,
      completedAt: true,
      list: { select: { id: true, name: true } },
      status: { select: { name: true, color: true } },
      assignees: { select: { userId: true } },
    },
    orderBy: [{ dueDate: "asc" }, { title: "asc" }],
  });

  const records: ScheduleTask[] = tasks.map((task) => ({
    id: task.id,
    title: task.title,
    priority: task.priority,
    startDate: task.startDate?.toISOString() ?? null,
    dueDate: task.dueDate?.toISOString() ?? null,
    completedAt: task.completedAt?.toISOString() ?? null,
    listId: task.list.id,
    listName: task.list.name,
    statusName: task.status?.name ?? null,
    statusColor: task.status?.color ?? null,
    assigneeIds: task.assignees.map((assignee) => assignee.userId),
  }));

  return <ScheduleBoard orgId={orgId} userId={session.user.id} canEdit={can(role, "edit")} tasks={records} />;
}
