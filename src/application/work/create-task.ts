import { parseInstant } from "@/domain/shared/instant";
import { fail, ok, type Result } from "@/domain/shared/result";
import { assertSchedule, normalizeTags, normalizeTitle, nextSortOrder, DEFAULT_PRIORITY, type Priority } from "@/domain/work/task";
import { requirePermission } from "@/application/work/authorize";
import type { WorkPorts } from "@/application/work/ports";

export type CreateTaskCommand = {
  organizationId: string;
  actorId: string;
  listId: string;
  title: string;
  description?: string | null;
  priority?: Priority;
  statusId?: string | null;
  dueDate?: string | null;
  startDate?: string | null;
  assigneeIds?: string[];
  parentId?: string | null;
  tags?: string[];
  source: "app" | "api";
};

export type CreatedTask = {
  id: string;
  title: string;
  assigneeIds: string[];
};

function optionalInstant(value: string | null | undefined): Result<Date | null> {
  if (value == null || value === "") return ok(null);
  const parsed = parseInstant(value);
  if (!parsed) return fail("invalid_date", "Invalid date");
  return ok(parsed);
}

export async function createTask(ports: WorkPorts, command: CreateTaskCommand): Promise<Result<CreatedTask>> {
  if (command.source !== "api") {
    const allowed = await requirePermission(ports.memberships, command.organizationId, command.actorId, "create");
    if (!allowed.ok) return allowed;
  }

  const listOrgId = await ports.catalog.organizationIdForList(command.listId);
  if (!listOrgId || listOrgId !== command.organizationId) {
    return fail("list_not_found", "List not found");
  }

  const assigneeIds = [...new Set(command.assigneeIds ?? [])];
  if (!(await ports.memberships.allAreMembers(command.organizationId, assigneeIds))) {
    return fail("assignees_not_members", "Assignees must be members of this organization");
  }

  const title = normalizeTitle(command.title);
  if (!title.ok) return title;

  const dueDate = optionalInstant(command.dueDate);
  if (!dueDate.ok) return dueDate;
  const startDate = optionalInstant(command.startDate);
  if (!startDate.ok) return startDate;
  const schedule = assertSchedule(startDate.value, dueDate.value);
  if (!schedule.ok) return schedule;

  const parentId = command.parentId || null;
  if (parentId) {
    const parent = await ports.catalog.parentTask(parentId);
    if (!parent || parent.listId !== command.listId) {
      return fail("invalid_parent", "Parent task must be in the same list");
    }
  }

  let statusId = command.statusId || null;
  if (statusId) {
    const status = await ports.catalog.listStatus(statusId);
    if (!status || status.listId !== command.listId) {
      return fail("invalid_status", "Invalid status for list");
    }
  } else {
    statusId = await ports.catalog.firstStatusId(command.listId);
  }

  const sortOrder = nextSortOrder(await ports.tasks.maxSortOrder(command.listId, parentId));
  const created = await ports.tasks.insert({
    listId: command.listId,
    title: title.value,
    description: command.description || null,
    priority: command.priority ?? DEFAULT_PRIORITY,
    statusId,
    parentId,
    dueDate: dueDate.value,
    startDate: startDate.value,
    tags: normalizeTags(command.tags ?? []),
    sortOrder,
    creatorId: command.actorId,
    assigneeIds,
    activity: {
      orgId: command.organizationId,
      actorId: command.actorId,
      action: "created",
      details: JSON.stringify(command.source === "api" ? { title: title.value, via: "api" } : { title: title.value }),
    },
  });

  return ok({ id: created.id, title: created.title, assigneeIds });
}
