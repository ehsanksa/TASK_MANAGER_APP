import Link from "next/link";
import { Target } from "lucide-react";
import { requireOrgAccess } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { can } from "@/lib/permissions";
import { formatDate } from "@/lib/utils";
import { GoalCreate } from "./goal-create";

function progress(current: number, target: number) {
  if (target <= 0) return 0;
  return Math.min(100, Math.round((current / target) * 100));
}

export default async function GoalsPage({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params;
  const { role } = await requireOrgAccess(orgId);
  const goals = await prisma.goal.findMany({
    where: { organizationId: orgId, archived: false },
    orderBy: { updatedAt: "desc" },
    include: { owner: { select: { name: true } } },
  });

  return (
    <div className="mx-auto max-w-3xl space-y-6 p-4 md:p-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Goals</h1>
        <p className="text-sm text-muted-foreground">Targets for this organization.</p>
      </div>
      {can(role, "create") ? <GoalCreate orgId={orgId} /> : null}
      {goals.length ? (
        <div className="space-y-2">
          {goals.map((goal) => {
            const percent = progress(goal.current, goal.target);
            return (
              <Link
                key={goal.id}
                href={`/app/${orgId}/goals/${goal.id}`}
                className="block rounded-lg border border-border bg-card px-4 py-3 hover:border-primary/40"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <Target className="h-4 w-4 shrink-0 text-muted-foreground" />
                    <div className="min-w-0">
                      <div className="truncate font-medium">{goal.title}</div>
                      <div className="text-xs text-muted-foreground">
                        {goal.current} / {goal.target}
                        {goal.unit ? ` ${goal.unit}` : ""} · {goal.owner.name}
                        {goal.dueDate ? ` · Due ${formatDate(goal.dueDate)}` : ""}
                      </div>
                    </div>
                  </div>
                  <span className="shrink-0 text-sm font-medium">{percent}%</span>
                </div>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted">
                  <div className="h-full rounded-full bg-primary" style={{ width: `${percent}%` }} />
                </div>
              </Link>
            );
          })}
        </div>
      ) : (
        <p className="rounded-lg border border-dashed border-border px-4 py-10 text-center text-sm text-muted-foreground">
          No goals yet.
        </p>
      )}
    </div>
  );
}
