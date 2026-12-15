import { notFound } from "next/navigation";
import { requireOrgAccess } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { can } from "@/lib/permissions";
import { GoalEditor } from "@/components/goals/goal-editor";

function dateInput(value: Date | null) {
  if (!value) return "";
  const month = String(value.getUTCMonth() + 1).padStart(2, "0");
  const day = String(value.getUTCDate()).padStart(2, "0");
  return `${value.getUTCFullYear()}-${month}-${day}`;
}

export default async function GoalPage({ params }: { params: Promise<{ orgId: string; goalId: string }> }) {
  const { orgId, goalId } = await params;
  const { role } = await requireOrgAccess(orgId);
  const goal = await prisma.goal.findFirst({
    where: { id: goalId, organizationId: orgId, archived: false },
  });
  if (!goal) notFound();

  return (
    <GoalEditor
      orgId={orgId}
      goalId={goal.id}
      initialTitle={goal.title}
      initialDescription={goal.description}
      initialTarget={goal.target}
      initialCurrent={goal.current}
      initialUnit={goal.unit}
      initialDue={dateInput(goal.dueDate)}
      canEdit={can(role, "edit")}
      canArchive={can(role, "delete")}
    />
  );
}
