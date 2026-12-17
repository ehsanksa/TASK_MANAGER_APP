import type { DomainError } from "@/domain/shared/result";

const STATUS: Record<DomainError["code"], number> = {
  forbidden: 403,
  list_not_found: 404,
  task_not_found: 404,
  goal_not_found: 404,
  invalid_status: 400,
  invalid_parent: 400,
  invalid_title: 400,
  invalid_date: 400,
  invalid_schedule: 400,
  invalid_minutes: 400,
  invalid_note: 400,
  invalid_goal: 400,
  invalid_progress: 400,
  invalid_estimate: 400,
  invalid_placement: 400,
  assignees_not_members: 400,
  organization_mismatch: 400,
  self_dependency: 400,
  dependency_cycle: 400,
  tasks_not_in_organization: 400,
};

export function domainErrorStatus(error: DomainError) {
  return STATUS[error.code];
}

export function domainErrorApiCode(error: DomainError) {
  if (error.code === "forbidden") return "forbidden";
  if (error.code === "list_not_found" || error.code === "task_not_found" || error.code === "goal_not_found") {
    return "not_found";
  }
  return "bad_request";
}
