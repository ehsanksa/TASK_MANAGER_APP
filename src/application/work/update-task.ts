import { parseInstant } from "@/domain/shared/instant";
import { fail, type Result } from "@/domain/shared/result";
import { assertSchedule, isDueWithinHours, type Priority } from "@/domain/work/task";
import { planTaskUpdate, type TaskUpdatePatch } from "@/domain/work/task-update";
import { requirePermission } from "@/application/work/authorize";
import type { WorkPorts } from "@/application/work/ports";

export type UpdateTaskCommand = {
  taskId: string;
  organizationId: string;
  actorId: string;
  source: "app" | "api";
  patch: {
    title?: string;
    description?: string | null;
    priority?: Priority;
    statusId?: string | null;
    dueDate?: string | null;
    startDate?: string | null;
    progress?: number;
    tags?: string[];
    estimateMin?: number | null;
    archived?: boolean;
    listId?: string;
    sortOrder?: number;
    assigneeIds?: string[];
  };
  activitySnapshot: Record<string, unknown>;
};

export type UpdatedTask = {
  id: string;
  title: string;
  changes: string[];
  addedAssigneeIds: string[];
  statusChanged: boolean;
  dueSoon: boolean;
};

function optionalInstant(value: string | null | undefined): Result<Date | null | undefined> {
  if (value === undefined) return { ok: true, value: undefined };
  if (value === null || value === "") return { ok: true, value: null };
  const parsed = parseInstant(value);
  if (!parsed) return fail("invalid_date", "Invalid date");
  return { ok: true, value: parsed };
}

export async function updateTask(ports: WorkPorts, command: UpdateTaskCommand): Promise<Result<UpdatedTask>> {
  const now = ports.clock.now();
  const orgId = await ports.catalog.organizationIdForTask(command.taskId);
  if (!orgId || orgId !== command.organizationId) return fail("task_not_found", "Task not found");

  if (command.source !== "api") {
    const allowed = await requirePermission(ports.memberships, orgId, command.actorId, "edit");
    if (!allowed.ok) return allowed;
  }

  const existing = await ports.tasks.load(command.taskId);
  if (!existing) return fail("task_not_found", "Task not found");

  const patchInput = { ...command.patch };
  const targetListId = patchInput.listId ?? existing.listId;
  if (patchInput.listId !== undefined && patchInput.listId !== existing.listId) {
    const destination = await ports.catalog.organizationIdForList(patchInput.listId);
    if (!destination) return fail("list_not_found", "Destination list not found");
    if (destination !== orgId) return fail("forbidden", "Forbidden");
    if (patchInput.statusId === undefined) {
      const current = existing.statusId ? await ports.catalog.listStatus(existing.statusId) : null;
      if (!current || current.listId !== targetListId) {
        patchInput.statusId = await ports.catalog.firstStatusId(targetListId);
      }
    }
  }

  const dueDate = optionalInstant(patchInput.dueDate);
  if (!dueDate.ok) return dueDate;
  const startDate = optionalInstant(patchInput.startDate);
  if (!startDate.ok) return startDate;
  if (dueDate.value !== undefined || startDate.value !== undefined) {
    const nextStart = startDate.value === undefined ? existing.startDate : startDate.value;
    const nextDue = dueDate.value === undefined ? existing.dueDate : dueDate.value;
    const schedule = assertSchedule(nextStart, nextDue);
    if (!schedule.ok) return schedule;
  }

  let statusCategory: "NOT_STARTED" | "ACTIVE" | "DONE" | "CLOSED" | null = null;
  if (patchInput.statusId) {
    const status = await ports.catalog.listStatus(patchInput.statusId);
    if (!status || status.listId !== targetListId) {
      return fail("invalid_status", "Invalid status for list");
    }
    statusCategory = status.category;
  }

  if (patchInput.assigneeIds && !(await ports.memberships.allAreMembers(orgId, patchInput.assigneeIds))) {
    return fail("assignees_not_members", "Assignees must be members of this organization");
  }

  const patch: TaskUpdatePatch = {
    ...patchInput,
    dueDate: dueDate.value,
    startDate: startDate.value,
  };
  const planned = planTaskUpdate({
    existing,
    patch,
    statusCategory,
    now,
  });
  if (!planned.ok) return planned;

  const details =
    command.source === "api"
      ? { via: "api", fields: Object.keys(command.activitySnapshot) }
      : { changes: planned.value.changes, ...command.activitySnapshot };
  const activity =
    command.source === "api" || planned.value.changes.length
      ? {
          taskId: command.taskId,
          orgId,
          actorId: command.actorId,
          action: "updated",
          details: JSON.stringify(details),
        }
      : null;

  await ports.tasks.save(command.taskId, planned.value.data, planned.value.assigneeIds, activity);

  const dueSoon = dueDate.value instanceof Date && isDueWithinHours(dueDate.value, now);
  return {
    ok: true,
    value: {
      id: existing.id,
      title: planned.value.data.title ?? existing.title,
      changes: planned.value.changes,
      addedAssigneeIds: planned.value.addedAssigneeIds,
      statusChanged: planned.value.statusChanged,
      dueSoon,
    },
  };
}
