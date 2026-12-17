import { fail, ok, type Result } from "@/domain/shared/result";

export const PRIORITIES = ["URGENT", "HIGH", "NORMAL", "LOW"] as const;

export type Priority = (typeof PRIORITIES)[number];

export const DEFAULT_PRIORITY: Priority = "NORMAL";

export const TASK_TITLE_MAX = 500;

export function nextSortOrder(currentMax: number | null | undefined) {
  return (currentMax ?? -1) + 1;
}

/** Equal dates are allowed. A start after the due date is not. */
export function assertSchedule(start: Date | null, due: Date | null): Result<true> {
  if (start && due && start.getTime() > due.getTime()) {
    return fail("invalid_schedule", "Start date must be on or before the due date");
  }
  return ok(true);
}

export function normalizeTitle(title: string): Result<string> {
  const trimmed = title.trim();
  if (!trimmed || trimmed.length > TASK_TITLE_MAX) {
    return fail("invalid_title", "Title must be 1–500 characters");
  }
  return ok(trimmed);
}

export function normalizeTags(tags: string[]) {
  return [...new Set(tags.map((tag) => tag.trim()).filter(Boolean))];
}

/** Due dates inside this window raise a due-soon notice. Past dates do not. */
export function isDueWithinHours(due: Date, now: Date, hours = 24) {
  const delta = (due.getTime() - now.getTime()) / 36e5;
  return delta > 0 && delta <= hours;
}

export function addedAssignees(previous: string[], next: string[]) {
  const current = new Set(previous);
  return next.filter((id) => !current.has(id));
}
