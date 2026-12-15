import { requireOrgAccess } from "@/lib/session";
import { getOrgHierarchy } from "@/lib/hierarchy";
import { prisma } from "@/lib/prisma";
import { can } from "@/lib/permissions";
import { activeOrgTaskWhere } from "@/lib/org-tasks";
import { CalendarBoard, type CalendarTask } from "@/components/calendar/calendar-board";

export default async function CalendarPage({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params;
  const { session, role } = await requireOrgAccess(orgId);

  const [tasks, hierarchy] = await Promise.all([
    prisma.task.findMany({
      where: activeOrgTaskWhere(orgId),
      select: {
        id: true,
        title: true,
        priority: true,
        startDate: true,
        dueDate: true,
        completedAt: true,
        list: { select: { name: true } },
        status: { select: { name: true, color: true } },
        assignees: { select: { userId: true } },
      },
      orderBy: [{ dueDate: "asc" }, { title: "asc" }],
    }),
    getOrgHierarchy(orgId),
  ]);

  const records: CalendarTask[] = tasks.map((task) => ({
    id: task.id,
    title: task.title,
    priority: task.priority,
    startDate: task.startDate?.toISOString() ?? null,
    dueDate: task.dueDate?.toISOString() ?? null,
    completedAt: task.completedAt?.toISOString() ?? null,
    listName: task.list.name,
    statusName: task.status?.name ?? null,
    statusColor: task.status?.color ?? null,
    assigneeIds: task.assignees.map((assignee) => assignee.userId),
  }));

  return (
    <CalendarBoard
      orgId={orgId}
      userId={session.user.id}
      canEdit={can(role, "edit")}
      tasks={records}
      hierarchy={hierarchy}
    />
  );
}
