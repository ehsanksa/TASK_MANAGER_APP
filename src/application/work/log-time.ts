import { ok, fail, type Result } from "@/domain/shared/result";
import { planTimeEntry } from "@/domain/work/time-entry";
import { requirePermission } from "@/application/work/authorize";
import type { TimeEntryRecord, WorkPorts } from "@/application/work/ports";

export type LogTimeCommand = {
  organizationId: string;
  actorId: string;
  workDate: string;
  minutes: number;
  note?: string;
  taskId?: string | null;
};

export async function logTime(ports: WorkPorts, command: LogTimeCommand): Promise<Result<TimeEntryRecord>> {
  const allowed = await requirePermission(ports.memberships, command.organizationId, command.actorId, "create");
  if (!allowed.ok) return allowed;

  const planned = planTimeEntry({
    workDate: command.workDate,
    minutes: command.minutes,
    note: command.note,
  });
  if (!planned.ok) return planned;

  const taskId = command.taskId || null;
  if (taskId && !(await ports.catalog.taskIsActiveInOrganization(command.organizationId, taskId))) {
    return fail("task_not_found", "Task not found");
  }

  const entry = await ports.timeEntries.insert({
    organizationId: command.organizationId,
    userId: command.actorId,
    taskId,
    workDate: planned.value.workDate,
    minutes: planned.value.minutes,
    note: planned.value.note,
  });
  return ok(entry);
}
