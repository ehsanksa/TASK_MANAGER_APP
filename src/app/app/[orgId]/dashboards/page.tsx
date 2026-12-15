import Link from "next/link";
import { requireOrgAccess } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { activeOrgTaskWhere } from "@/lib/org-tasks";
import { calendarDate, formatDate, isOverdue } from "@/lib/utils";

const PRIORITY_ORDER = ["URGENT", "HIGH", "NORMAL", "LOW"] as const;

const PRIORITY_LABEL: Record<string, string> = {
  URGENT: "Urgent",
  HIGH: "High",
  NORMAL: "Normal",
  LOW: "Low",
};

function weekBounds(now = new Date()) {
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  const mondayIndex = (today.getDay() + 6) % 7;
  const start = new Date(today);
  start.setDate(today.getDate() - mondayIndex);
  const end = new Date(start);
  end.setDate(start.getDate() + 6);
  end.setHours(23, 59, 59, 999);
  return { start, end };
}

function BarList({
  rows,
}: {
  rows: { key: string; label: string; count: number; color?: string; href?: string }[];
}) {
  const max = Math.max(1, ...rows.map((row) => row.count));
  if (!rows.length) {
    return <p className="text-sm text-muted-foreground">Nothing to chart yet.</p>;
  }
  return (
    <div className="max-h-64 space-y-2 overflow-auto pr-1">
      {rows.map((row) => {
        const label = <span className="truncate">{row.label}</span>;
        return (
          <div key={row.key} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 text-sm">
            <div className="min-w-0">
              <div className="mb-1 flex items-center gap-2">
                <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: row.color ?? "#64748B" }} />
                {row.href ? (
                  <Link href={row.href} className="truncate hover:underline">
                    {row.label}
                  </Link>
                ) : (
                  label
                )}
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-primary"
                  style={{ width: row.count ? `${(row.count / max) * 100}%` : "0%", backgroundColor: row.color }}
                />
              </div>
            </div>
            <span className="tabular-nums text-muted-foreground">{row.count}</span>
          </div>
        );
      })}
    </div>
  );
}

export default async function DashboardsPage({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params;
  await requireOrgAccess(orgId);
  const { start, end } = weekBounds();

  const tasks = await prisma.task.findMany({
    where: activeOrgTaskWhere(orgId),
    select: {
      id: true,
      title: true,
      priority: true,
      dueDate: true,
      completedAt: true,
      list: { select: { id: true, name: true } },
      status: { select: { name: true, color: true } },
      assignees: { select: { user: { select: { id: true, name: true } } } },
    },
    orderBy: [{ dueDate: "asc" }, { title: "asc" }],
  });

  const open = tasks.filter((task) => !task.completedAt);
  const overdue = open.filter((task) => isOverdue(task.dueDate, false));
  const dueThisWeek = open.filter((task) => {
    const day = calendarDate(task.dueDate);
    return day ? day.getTime() >= start.getTime() && day.getTime() <= end.getTime() : false;
  });
  const completedThisWeek = tasks.filter(
    (task) => task.completedAt && task.completedAt >= start && task.completedAt <= end
  );

  const statusMap = new Map<string, { label: string; count: number; color: string }>();
  for (const task of open) {
    const label = task.status?.name ?? "No status";
    const current = statusMap.get(label) ?? { label, count: 0, color: task.status?.color ?? "#64748B" };
    current.count += 1;
    statusMap.set(label, current);
  }

  const priorityRows = PRIORITY_ORDER.map((priority) => ({
    key: priority,
    label: PRIORITY_LABEL[priority],
    count: open.filter((task) => task.priority === priority).length,
    color: priority === "URGENT" ? "#DC2626" : priority === "HIGH" ? "#D97706" : priority === "LOW" ? "#94A3B8" : "#6366F1",
  }));

  const listMap = new Map<string, { label: string; count: number }>();
  for (const task of open) {
    const current = listMap.get(task.list.id) ?? { label: task.list.name, count: 0 };
    current.count += 1;
    listMap.set(task.list.id, current);
  }

  const people = new Map<string, { label: string; count: number }>();
  let unassigned = 0;
  for (const task of open) {
    if (!task.assignees.length) {
      unassigned += 1;
      continue;
    }
    for (const assignee of task.assignees) {
      const current = people.get(assignee.user.id) ?? { label: assignee.user.name, count: 0 };
      current.count += 1;
      people.set(assignee.user.id, current);
    }
  }

  const kpis = [
    { label: "Open", value: open.length },
    { label: "Overdue", value: overdue.length },
    { label: "Due this week", value: dueThisWeek.length },
    { label: "Completed this week", value: completedThisWeek.length },
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-4 md:p-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Dashboards</h1>
          <p className="text-sm text-muted-foreground">Open work across this organization. Archived lists are left out.</p>
        </div>
        <Link href={`/app/${orgId}/timeline`} className="text-sm font-medium text-primary hover:underline">
          Open timeline
        </Link>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((kpi) => (
          <section key={kpi.label} className="rounded-lg border border-border bg-card p-4">
            <div className="text-sm text-muted-foreground">{kpi.label}</div>
            <div className="mt-2 text-3xl font-semibold tracking-tight">{kpi.value}</div>
          </section>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-lg border border-border bg-card p-4">
          <h2 className="mb-3 text-base font-semibold">Open by status</h2>
          <BarList
            rows={[...statusMap.values()]
              .sort((a, b) => b.count - a.count)
              .map((row) => ({ key: row.label, label: row.label, count: row.count, color: row.color }))}
          />
        </section>
        <section className="rounded-lg border border-border bg-card p-4">
          <h2 className="mb-3 text-base font-semibold">Open by priority</h2>
          <BarList rows={priorityRows} />
        </section>
        <section className="rounded-lg border border-border bg-card p-4">
          <h2 className="mb-3 text-base font-semibold">Assignee load</h2>
          <BarList
            rows={[
              ...[...people.entries()]
                .sort((a, b) => b[1].count - a[1].count)
                .map(([id, row]) => ({ key: id, label: row.label, count: row.count })),
              ...(unassigned ? [{ key: "unassigned", label: "Unassigned", count: unassigned, color: "#94A3B8" }] : []),
            ]}
          />
        </section>
        <section className="rounded-lg border border-border bg-card p-4">
          <h2 className="mb-3 text-base font-semibold">Lists with open work</h2>
          <BarList
            rows={[...listMap.entries()]
              .sort((a, b) => b[1].count - a[1].count)
              .map(([id, row]) => ({
                key: id,
                label: row.label,
                count: row.count,
                href: `/app/${orgId}/lists/${id}`,
              }))}
          />
        </section>
      </div>

      <section className="rounded-lg border border-border bg-card p-4">
        <h2 className="mb-3 text-base font-semibold">Overdue · {overdue.length}</h2>
        {overdue.length ? (
          <div className="max-h-80 space-y-2 overflow-auto pr-1">
            {overdue.map((task) => (
              <Link
                key={task.id}
                href={`/app/${orgId}/tasks/${task.id}`}
                className="flex items-center justify-between gap-3 rounded-md border border-border px-3 py-2 hover:border-primary/40"
              >
                <div className="min-w-0">
                  <div className="truncate text-sm font-medium">{task.title}</div>
                  <div className="text-xs text-muted-foreground">{task.list.name}</div>
                </div>
                <span className="shrink-0 text-xs text-destructive">{formatDate(task.dueDate)}</span>
              </Link>
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">No overdue tasks.</p>
        )}
      </section>
    </div>
  );
}
