import Link from "next/link";
import { requireOrgAccess } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { activeOrgTaskWhere } from "@/lib/org-tasks";
import { greetingForNow, formatDate, formatEstimate, isDueToday, isOverdue } from "@/lib/utils";
import { StatusPill } from "@/components/tasks/status-pill";
import { PriorityBadge } from "@/components/tasks/priority-badge";
import { OpenCreateButton } from "@/components/tasks/open-create-button";

function startOfWeek(date: Date) {
  const day = new Date(date);
  day.setHours(0, 0, 0, 0);
  const offset = day.getDay() === 0 ? 6 : day.getDay() - 1;
  day.setDate(day.getDate() - offset);
  return day;
}

export default async function HomePage({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params;
  const { session, membership } = await requireOrgAccess(orgId);
  const userId = session.user.id;

  const [tasks, documents, favorites, tracked] = await Promise.all([
    prisma.task.findMany({
      where: {
        ...activeOrgTaskWhere(orgId),
        parentId: null,
        assignees: { some: { userId } },
      },
      include: { status: true, list: true },
      orderBy: { dueDate: "asc" },
    }),
    prisma.document.findMany({
      where: { organizationId: orgId, archived: false },
      orderBy: { updatedAt: "desc" },
      take: 5,
      select: { id: true, title: true, updatedAt: true },
    }),
    prisma.favorite.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: 12,
    }),
    prisma.timeEntry.aggregate({
      where: {
        organizationId: orgId,
        userId,
        workDate: new Date(Date.UTC(new Date().getFullYear(), new Date().getMonth(), new Date().getDate())),
      },
      _sum: { minutes: true },
    }),
  ]);

  const taskIds = favorites.filter((item) => item.targetType === "task").map((item) => item.targetId);
  const listIds = favorites.filter((item) => item.targetType === "list").map((item) => item.targetId);
  const [favoriteTasks, favoriteLists] = await Promise.all([
    taskIds.length
      ? prisma.task.findMany({
          where: { id: { in: taskIds }, ...activeOrgTaskWhere(orgId) },
          select: { id: true, title: true },
        })
      : Promise.resolve([]),
    listIds.length
      ? prisma.list.findMany({
          where: {
            id: { in: listIds },
            archived: false,
            OR: [
              { folder: { space: { workspace: { organizationId: orgId } } } },
              { space: { workspace: { organizationId: orgId } } },
            ],
          },
          select: { id: true, name: true },
        })
      : Promise.resolve([]),
  ]);

  const pinned = [
    ...favoriteTasks.map((task) => ({ id: task.id, name: task.title, href: `/app/${orgId}/tasks/${task.id}`, kind: "Task" })),
    ...favoriteLists.map((list) => ({ id: list.id, name: list.name, href: `/app/${orgId}/lists/${list.id}`, kind: "List" })),
  ].slice(0, 6);

  const assigned = tasks.filter((task) => !task.completedAt).length;
  const dueToday = tasks.filter((task) => isDueToday(task.dueDate) && !task.completedAt).length;
  const overdue = tasks.filter((task) => isOverdue(task.dueDate, !!task.completedAt)).length;
  const weekAgo = new Date(Date.now() - 7 * 86400000);
  const completedWeek = tasks.filter((task) => task.completedAt && task.completedAt >= weekAgo).length;
  const agenda = tasks.filter((task) => !task.completedAt && task.dueDate).slice(0, 5);
  const weekStart = startOfWeek(new Date());
  const weekDays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((label, index) => {
    const day = new Date(weekStart);
    day.setDate(weekStart.getDate() + index);
    const next = new Date(day);
    next.setDate(day.getDate() + 1);
    const completed = tasks.filter((task) => task.completedAt && task.completedAt >= day && task.completedAt < next).length;
    return { label, completed };
  });
  const weekMax = Math.max(1, ...weekDays.map((day) => day.completed));
  const minutesToday = tracked._sum.minutes ?? 0;

  const kpis = [
    { label: "Assigned to me", value: assigned, href: "my-tasks" },
    { label: "Due today", value: dueToday, href: "my-tasks?group=today" },
    { label: "Overdue", value: overdue, href: "my-tasks?group=overdue" },
    { label: "Completed this week", value: completedWeek, href: "my-tasks?tab=completed" },
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-4 md:p-6 animate-fade-in">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            {greetingForNow()}, {membership.user.name.split(" ")[0]}
          </h1>
          <p className="text-sm text-muted-foreground">
            {new Date().toLocaleDateString(undefined, {
              weekday: "long",
              month: "long",
              day: "numeric",
            })}
          </p>
        </div>
        <OpenCreateButton />
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((kpi) => (
          <Link
            key={kpi.label}
            href={`/app/${orgId}/${kpi.href}`}
            className="rounded-lg border border-border bg-card p-4 transition hover:border-primary/40"
          >
            <div className="text-sm text-muted-foreground">{kpi.label}</div>
            <div className="mt-2 text-3xl font-semibold tracking-tight">{kpi.value}</div>
          </Link>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-lg border border-border bg-card p-4">
          <div className="mb-3 flex items-center justify-between gap-3">
            <h2 className="text-base font-semibold">Coming up</h2>
            <Link href={`/app/${orgId}/calendar`} className="text-sm font-medium text-primary hover:underline">
              Calendar
            </Link>
          </div>
          <div className="space-y-2">
            {agenda.length ? (
              agenda.map((task) => (
                <Link
                  key={task.id}
                  href={`/app/${orgId}/tasks/${task.id}`}
                  className="flex items-center justify-between gap-3 rounded-md border border-border px-3 py-2 hover:bg-muted/40"
                >
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium">{task.title}</div>
                    <div className="text-xs text-muted-foreground">{task.list.name}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    {task.status ? <StatusPill name={task.status.name} color={task.status.color} /> : null}
                    <span className="text-xs text-muted-foreground">{formatDate(task.dueDate)}</span>
                  </div>
                </Link>
              ))
            ) : (
              <p className="text-sm text-muted-foreground">No upcoming assigned tasks with due dates.</p>
            )}
          </div>
        </section>

        <section className="rounded-lg border border-border bg-card p-4">
          <h2 className="mb-3 text-base font-semibold">Priorities</h2>
          <div className="space-y-2">
            {tasks
              .filter((task) => !task.completedAt && (task.priority === "URGENT" || task.priority === "HIGH"))
              .slice(0, 6)
              .map((task) => (
                <Link
                  key={task.id}
                  href={`/app/${orgId}/tasks/${task.id}`}
                  className="flex items-center justify-between gap-3 rounded-md border border-border px-3 py-2 hover:bg-muted/40"
                >
                  <span className="truncate text-sm font-medium">{task.title}</span>
                  <PriorityBadge priority={task.priority} />
                </Link>
              ))}
            {!tasks.some((task) => !task.completedAt && (task.priority === "URGENT" || task.priority === "HIGH")) ? (
              <p className="text-sm text-muted-foreground">No urgent or high-priority work right now.</p>
            ) : null}
          </div>
        </section>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <section className="rounded-lg border border-border bg-card p-4">
          <h2 className="mb-3 text-base font-semibold">Completed this week</h2>
          <div className="flex h-28 items-end gap-2">
            {weekDays.map((day) => (
              <div key={day.label} className="flex flex-1 flex-col items-center gap-1">
                <div className="flex h-20 w-full items-end">
                  <div
                    className="w-full rounded-sm bg-primary"
                    style={{ height: `${Math.max(day.completed ? 8 : 0, (day.completed / weekMax) * 100)}%` }}
                    title={`${day.completed} completed`}
                  />
                </div>
                <span className="text-[10px] text-muted-foreground">{day.label}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-lg border border-border bg-card p-4">
          <div className="mb-3 flex items-center justify-between gap-3">
            <h2 className="text-base font-semibold">Time today</h2>
            <Link href={`/app/${orgId}/timesheets`} className="text-sm font-medium text-primary hover:underline">
              Timesheet
            </Link>
          </div>
          <div className="text-3xl font-semibold tracking-tight">{formatEstimate(minutesToday) ?? "0m"}</div>
          <p className="mt-1 text-sm text-muted-foreground">Recorded for you today. Use the header timer to add more.</p>
        </section>

        <section className="rounded-lg border border-border bg-card p-4">
          <h2 className="mb-3 text-base font-semibold">Following</h2>
          <div className="space-y-2">
            {pinned.length ? (
              pinned.map((item) => (
                <Link key={`${item.kind}:${item.id}`} href={item.href} className="block truncate text-sm hover:underline">
                  <span className="text-muted-foreground">{item.kind} · </span>
                  {item.name}
                </Link>
              ))
            ) : (
              <p className="text-sm text-muted-foreground">Follow a task or favorite a list to pin it here.</p>
            )}
          </div>
        </section>
      </div>

      <section className="rounded-lg border border-border bg-card p-4">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="text-base font-semibold">Recent documents</h2>
          <Link href={`/app/${orgId}/documents`} className="text-sm font-medium text-primary hover:underline">
            Documents
          </Link>
        </div>
        <div className="space-y-2">
          {documents.length ? (
            documents.map((document) => (
              <Link
                key={document.id}
                href={`/app/${orgId}/documents/${document.id}`}
                className="flex items-center justify-between gap-3 rounded-md border border-border px-3 py-2 hover:bg-muted/40"
              >
                <span className="truncate text-sm font-medium">{document.title}</span>
                <span className="text-xs text-muted-foreground">{formatDate(document.updatedAt)}</span>
              </Link>
            ))
          ) : (
            <p className="text-sm text-muted-foreground">No documents yet.</p>
          )}
        </div>
      </section>
    </div>
  );
}
