import { notFound } from "next/navigation";
import { requireOrgAccess } from "@/lib/session";
import { getOrgIdFromTask } from "@/lib/api-helpers";
import { publicUserSelect, taskInclude } from "@/lib/hierarchy";
import { prisma } from "@/lib/prisma";
import { formatDate, formatEstimate, parseTags } from "@/lib/utils";
import { StatusPill } from "@/components/tasks/status-pill";
import { PriorityBadge } from "@/components/tasks/priority-badge";
import { AssigneeAvatars } from "@/components/tasks/assignee-avatars";
import { TaskFullPageEditor } from "@/components/tasks/task-full-page-editor";

export default async function TaskFullPage({
  params,
}: {
  params: Promise<{ orgId: string; taskId: string }>;
}) {
  const { orgId, taskId } = await params;
  await requireOrgAccess(orgId);

  const taskOrgId = await getOrgIdFromTask(taskId);
  if (!taskOrgId || taskOrgId !== orgId) notFound();

  const task = await prisma.task.findUnique({
    where: { id: taskId },
    include: taskInclude,
  });
  if (!task) notFound();

  const members = await prisma.membership.findMany({
    where: { organizationId: orgId },
    include: { user: { select: publicUserSelect } },
  });

  const breadcrumb = [
    task.list.folder?.space?.workspace?.name ?? task.list.space?.workspace?.name,
    task.list.folder?.name,
    task.list.name,
  ]
    .filter(Boolean)
    .join(" / ");

  return (
    <div className="mx-auto grid max-w-6xl gap-6 p-4 md:grid-cols-[1fr_320px] md:p-6 animate-fade-in">
      <div className="space-y-4">
        <div>
          <div className="mb-2 text-xs text-muted-foreground">{breadcrumb}</div>
          <TaskFullPageEditor
            orgId={orgId}
            task={JSON.parse(JSON.stringify(task))}
            members={members.map((m) => ({
              id: m.user.id,
              name: m.user.name,
              email: m.user.email,
              image: m.user.image,
            }))}
          />
        </div>
      </div>

      <aside className="space-y-4">
        <div className="rounded-lg border border-border bg-card p-4">
          <h2 className="mb-3 text-sm font-semibold">Properties</h2>
          <div className="space-y-3 text-sm">
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">Status</span>
              {task.status ? <StatusPill name={task.status.name} color={task.status.color} /> : "—"}
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">Priority</span>
              <PriorityBadge priority={task.priority} />
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">Assignees</span>
              <AssigneeAvatars assignees={task.assignees} />
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">Start</span>
              <span>{formatDate(task.startDate) ?? "—"}</span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">Due</span>
              <span>{formatDate(task.dueDate) ?? "—"}</span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">Estimate</span>
              <span>{formatEstimate(task.estimateMin) ?? "—"}</span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">Progress</span>
              <span>{task.progress}%</span>
            </div>
            {parseTags(task.tags).length ? (
              <div className="flex flex-wrap gap-1 pt-1">
                {parseTags(task.tags).map((tag) => (
                  <span key={tag} className="rounded bg-muted px-2 py-0.5 text-xs">
                    {tag}
                  </span>
                ))}
              </div>
            ) : null}
          </div>
        </div>

        <div className="rounded-lg border border-border bg-card p-4">
          <h2 className="mb-3 text-sm font-semibold">Activity</h2>
          <div className="space-y-2">
            {task.activities.map((activity) => (
              <div key={activity.id} className="text-sm">
                <span className="font-medium">{activity.actor.name}</span>{" "}
                <span className="text-muted-foreground">{activity.action}</span>
                <div className="text-xs text-muted-foreground">{formatDate(activity.createdAt)}</div>
              </div>
            ))}
          </div>
        </div>
      </aside>
    </div>
  );
}
