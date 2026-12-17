import { parseCalendarDate } from "@/domain/shared/calendar-date";
import { fail, ok, type Result } from "@/domain/shared/result";

export const GOAL_TARGET_MAX = 1_000_000;
export const GOAL_TITLE_MAX = 200;

export function goalProgressPercent(current: number, target: number) {
  if (!Number.isFinite(target) || target <= 0 || !Number.isFinite(current)) return 0;
  return Math.min(100, Math.round((current / target) * 100));
}

export type GoalChange = {
  title?: string;
  description?: string;
  target?: number;
  current?: number;
  unit?: string;
  dueDate?: Date | null;
  archived?: boolean;
};

export function planGoalChange(patch: {
  title?: string;
  description?: string;
  target?: number;
  current?: number;
  unit?: string;
  dueDate?: string | null;
  archived?: boolean;
}): Result<GoalChange> {
  const change: GoalChange = {};
  if (patch.title !== undefined) {
    const title = patch.title.trim();
    if (!title || title.length > GOAL_TITLE_MAX) return fail("invalid_goal", "Invalid goal");
    change.title = title;
  }
  if (patch.description !== undefined) {
    if (patch.description.length > 4000) return fail("invalid_goal", "Invalid goal");
    change.description = patch.description;
  }
  if (patch.target !== undefined) {
    if (!Number.isInteger(patch.target) || patch.target < 1 || patch.target > GOAL_TARGET_MAX) {
      return fail("invalid_goal", "Invalid goal");
    }
    change.target = patch.target;
  }
  if (patch.current !== undefined) {
    if (!Number.isInteger(patch.current) || patch.current < 0 || patch.current > GOAL_TARGET_MAX) {
      return fail("invalid_goal", "Invalid goal");
    }
    change.current = patch.current;
  }
  if (patch.unit !== undefined) {
    const unit = patch.unit.trim();
    if (unit.length > 40) return fail("invalid_goal", "Invalid goal");
    change.unit = unit;
  }
  if (patch.dueDate === null) change.dueDate = null;
  if (typeof patch.dueDate === "string") {
    const dueDate = parseCalendarDate(patch.dueDate);
    if (!dueDate) return fail("invalid_date", "Invalid date");
    change.dueDate = dueDate;
  }
  if (patch.archived !== undefined) change.archived = patch.archived;
  return ok(change);
}
