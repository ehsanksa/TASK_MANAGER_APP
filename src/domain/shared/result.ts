export type DomainErrorCode =
  | "forbidden"
  | "list_not_found"
  | "task_not_found"
  | "goal_not_found"
  | "invalid_status"
  | "invalid_parent"
  | "invalid_title"
  | "invalid_date"
  | "invalid_schedule"
  | "invalid_minutes"
  | "invalid_note"
  | "invalid_goal"
  | "invalid_progress"
  | "invalid_estimate"
  | "invalid_placement"
  | "assignees_not_members"
  | "organization_mismatch"
  | "self_dependency"
  | "dependency_cycle"
  | "tasks_not_in_organization";

export type DomainError = {
  code: DomainErrorCode;
  message: string;
};

export type Result<T> = { ok: true; value: T } | { ok: false; error: DomainError };

export function ok<T>(value: T): Result<T> {
  return { ok: true, value };
}

export function fail(code: DomainErrorCode, message: string): Result<never> {
  return { ok: false, error: { code, message } };
}
