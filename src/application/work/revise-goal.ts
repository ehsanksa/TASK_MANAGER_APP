import { fail, ok, type Result } from "@/domain/shared/result";
import { planGoalChange } from "@/domain/work/goal";
import { requirePermission } from "@/application/work/authorize";
import type { GoalRecord, WorkPorts } from "@/application/work/ports";

export type ReviseGoalCommand = {
  organizationId: string;
  goalId: string;
  actorId: string;
  title?: string;
  description?: string;
  target?: number;
  current?: number;
  unit?: string;
  dueDate?: string | null;
  archived?: boolean;
};

export async function reviseGoal(ports: WorkPorts, command: ReviseGoalCommand): Promise<Result<GoalRecord>> {
  const action = command.archived ? "delete" : "edit";
  const allowed = await requirePermission(ports.memberships, command.organizationId, command.actorId, action);
  if (!allowed.ok) return allowed;

  const existing = await ports.goals.find(command.organizationId, command.goalId, command.archived === false);
  if (!existing) return fail("goal_not_found", "Goal not found");

  const change = planGoalChange(command);
  if (!change.ok) return change;

  const goal = await ports.goals.save(command.goalId, change.value);
  return ok(goal);
}
