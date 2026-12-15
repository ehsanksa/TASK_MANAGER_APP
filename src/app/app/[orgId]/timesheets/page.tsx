import Link from "next/link";
import { requireOrgAccess } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { can } from "@/lib/permissions";
import { activeOrgTaskWhere } from "@/lib/org-tasks";
import { formatDate } from "@/lib/utils";
import { TimeEntryForm } from "./time-entry-form";
import { TimeEntryDelete } from "./time-entry-delete";

function mondayOf(day: Date) {
  const today = new Date(day);
  today.setHours(0, 0, 0, 0);
  const mondayIndex = (today.getDay() + 6) % 7;
  const start = new Date(today);
  start.setDate(today.getDate() - mondayIndex);
  return start;
}

function parseDateOnly(value: string | undefined) {
  if (!value) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  if (date.getFullYear() !== Number(match[1]) || date.getMonth() !== Number(match[2]) - 1) return null;
  return date;
}

function dateParam(day: Date) {
  const month = String(day.getMonth() + 1).padStart(2, "0");
  const date = String(day.getDate()).padStart(2, "0");
  return `${day.getFullYear()}-${month}-${date}`;
}

function utcDay(local: Date) {
  return new Date(Date.UTC(local.getFullYear(), local.getMonth(), local.getDate()));
}

function formatMinutes(minutes: number) {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (!hours) return `${rest}m`;
  if (!rest) return `${hours}h`;
  return `${hours}h ${rest}m`;
}

export default async function TimesheetsPage({
  params,
  searchParams,
}: {
  params: Promise<{ orgId: string }>;
  searchParams: Promise<{ week?: string; scope?: string }>;
}) {
  const { orgId } = await params;
  const { week, scope } = await searchParams;
  const { role, session } = await requireOrgAccess(orgId);
  const canReview = can(role, "delete");
  const seeEveryone = scope === "all" && canReview;

  const monday = mondayOf(parseDateOnly(week) ?? new Date());
  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);
  const nextMonday = new Date(monday);
  nextMonday.setDate(monday.getDate() + 7);
  const previousMonday = new Date(monday);
  previousMonday.setDate(monday.getDate() - 7);

  const [entries, tasks] = await Promise.all([
    prisma.timeEntry.findMany({
      where: {
        organizationId: orgId,
        workDate: { gte: utcDay(monday), lt: utcDay(nextMonday) },
        ...(seeEveryone ? {} : { userId: session.user.id }),
      },
      orderBy: [{ workDate: "asc" }, { createdAt: "asc" }],
      include: {
        user: { select: { id: true, name: true } },
        task: { select: { id: true, title: true } },
      },
    }),
    prisma.task.findMany({
      where: activeOrgTaskWhere(orgId),
      select: { id: true, title: true },
      orderBy: { title: "asc" },
      take: 200,
    }),
  ]);

  const total = entries.reduce((sum, entry) => sum + entry.minutes, 0);
  const weekQuery = `week=${dateParam(monday)}`;
  const scopeQuery = seeEveryone ? "&scope=all" : "";

  return (
    <div className="mx-auto max-w-3xl space-y-6 p-4 md:p-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Timesheets</h1>
          <p className="text-sm text-muted-foreground">
            {formatDate(monday)} – {formatDate(sunday)} · {formatMinutes(total)}
            {seeEveryone ? " · Everyone" : " · Mine"}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <Link className="hover:underline" href={`/app/${orgId}/timesheets?week=${dateParam(previousMonday)}${scopeQuery}`}>
            Previous
          </Link>
          <Link className="hover:underline" href={`/app/${orgId}/timesheets?week=${dateParam(nextMonday)}${scopeQuery}`}>
            Next
          </Link>
          {canReview ? (
            seeEveryone ? (
              <Link className="font-medium text-primary hover:underline" href={`/app/${orgId}/timesheets?${weekQuery}`}>
                Mine
              </Link>
            ) : (
              <Link className="font-medium text-primary hover:underline" href={`/app/${orgId}/timesheets?${weekQuery}&scope=all`}>
                Everyone
              </Link>
            )
          ) : null}
        </div>
      </div>
      {can(role, "create") ? (
        <TimeEntryForm orgId={orgId} tasks={tasks} defaultDate={dateParam(new Date())} scope={seeEveryone ? "all" : undefined} />
      ) : null}
      {entries.length ? (
        <div className="space-y-2">
          {entries.map((entry) => (
            <div key={entry.id} className="flex items-center justify-between gap-3 rounded-lg border border-border bg-card px-4 py-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-baseline gap-x-2">
                  <span className="font-medium">{formatMinutes(entry.minutes)}</span>
                  <span className="text-xs text-muted-foreground">{formatDate(entry.workDate)}</span>
                  {seeEveryone ? <span className="text-xs text-muted-foreground">{entry.user.name}</span> : null}
                </div>
                {entry.task ? (
                  <Link href={`/app/${orgId}/tasks/${entry.task.id}`} className="block truncate text-sm hover:underline">
                    {entry.task.title}
                  </Link>
                ) : null}
                {entry.note ? <p className="truncate text-sm text-muted-foreground">{entry.note}</p> : null}
              </div>
              {entry.user.id === session.user.id || canReview ? <TimeEntryDelete orgId={orgId} entryId={entry.id} /> : null}
            </div>
          ))}
        </div>
      ) : (
        <p className="rounded-lg border border-dashed border-border px-4 py-10 text-center text-sm text-muted-foreground">
          No time logged this week.
        </p>
      )}
    </div>
  );
}
