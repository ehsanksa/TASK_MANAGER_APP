import { completionTimestamp, type StatusCategory } from "@/domain/work/status";
import { addedAssignees, normalizeTags, type Priority } from "@/domain/work/task";
import { fail, ok, type Result } from "@/domain/shared/result";

export type TaskUpdatePatch = {
  title?: string;
  description?: string | null;
  priority?: Priority;
  statusId?: string | null;
  dueDate?: Date | null;
  startDate?: Date | null;
  progress?: number;
  tags?: string[];
  estimateMin?: number | null;
  archived?: boolean;
  listId?: string;
  sortOrder?: number;
  assigneeIds?: string[];
};

export type TaskWrite = {
  title?: string;
  description?: string | null;
  priority?: Priority;
  statusId?: string | null;
  dueDate?: Date | null;
  startDate?: Date | null;
  progress?: number;
  tags?: string;
  estimateMin?: number | null;
  archived?: boolean;
  listId?: string;
  sortOrder?: number;
  completedAt?: Date | null;
};

export type TaskUpdatePlan = {
  data: TaskWrite;
  changes: string[];
  assigneeIds?: string[];
  addedAssigneeIds: string[];
  statusChanged: boolean;
};

export function planTaskUpdate(input: {
  existing: {
    title: string;
    priority: Priority;
    statusId: string | null;
    estimateMin: number | null;
    assigneeIds: string[];
  };
  patch: TaskUpdatePatch;
  statusCategory: StatusCategory | null;
  now: Date;
}): Result<TaskUpdatePlan> {
  const { existing, patch, now } = input;
  if (patch.progress !== undefined && (!Number.isInteger(patch.progress) || patch.progress < 0 || patch.progress > 100)) {
    return fail("invalid_progress", "Progress must be a whole number from 0 to 100");
  }
  if (
    patch.estimateMin !== undefined &&
    patch.estimateMin !== null &&
    (!Number.isInteger(patch.estimateMin) || patch.estimateMin < 0 || patch.estimateMin > 100000)
  ) {
    return fail("invalid_estimate", "Estimate must be between 0 and 100000 minutes");
  }
  if (patch.title !== undefined) {
    const title = patch.title.trim();
    if (!title || title.length > 500) return fail("invalid_title", "Title must be 1–500 characters");
  }

  const data: TaskWrite = {};
  const changes: string[] = [];

  if (patch.title !== undefined && patch.title.trim() !== existing.title) {
    data.title = patch.title.trim();
    changes.push("title");
  }
  if (patch.description !== undefined) {
    data.description = patch.description;
    changes.push("description");
  }
  if (patch.priority !== undefined && patch.priority !== existing.priority) {
    data.priority = patch.priority;
    changes.push("priority");
  }
  if (patch.dueDate !== undefined) {
    data.dueDate = patch.dueDate;
    changes.push("dueDate");
  }
  if (patch.startDate !== undefined) {
    data.startDate = patch.startDate;
    changes.push("startDate");
  }
  if (patch.progress !== undefined) {
    data.progress = patch.progress;
    changes.push("progress");
  }
  if (patch.tags !== undefined) {
    data.tags = JSON.stringify(normalizeTags(patch.tags));
    changes.push("tags");
  }
  if (patch.estimateMin !== undefined && patch.estimateMin !== existing.estimateMin) {
    data.estimateMin = patch.estimateMin;
    changes.push("estimate");
  }
  if (patch.archived !== undefined) {
    data.archived = patch.archived;
    changes.push("archived");
  }
  if (patch.listId !== undefined) {
    data.listId = patch.listId;
    changes.push("list");
  }
  if (patch.sortOrder !== undefined) {
    data.sortOrder = patch.sortOrder;
  }

  let statusChanged = false;
  if (patch.statusId !== undefined && patch.statusId !== existing.statusId) {
    data.statusId = patch.statusId;
    data.completedAt = completionTimestamp(patch.statusId ? input.statusCategory : null, now);
    changes.push("status");
    statusChanged = true;
  }

  let assigneeIds: string[] | undefined;
  let addedAssigneeIds: string[] = [];
  if (patch.assigneeIds) {
    assigneeIds = [...new Set(patch.assigneeIds)];
    addedAssigneeIds = addedAssignees(existing.assigneeIds, assigneeIds);
    changes.push("assignees");
  }

  return ok({ data, changes, assigneeIds, addedAssigneeIds, statusChanged });
}
