import { fail, ok, type Result } from "@/domain/shared/result";
import { planTaskDependency } from "@/domain/work/task-dependency";
import { requirePermission } from "@/application/work/authorize";
import type { DependencyRecord, WorkPorts } from "@/application/work/ports";

export type TaskLinkCommand = {
  organizationId: string;
  actorId: string;
  blockerId: string;
  blockedId: string;
};

async function bothInOrganization(ports: WorkPorts, organizationId: string, blockerId: string, blockedId: string) {
  if (blockerId === blockedId) return false;
  const [blockerOrg, blockedOrg] = await Promise.all([
    ports.catalog.organizationIdForTask(blockerId),
    ports.catalog.organizationIdForTask(blockedId),
  ]);
  return blockerOrg === organizationId && blockedOrg === organizationId;
}

export async function linkTasks(ports: WorkPorts, command: TaskLinkCommand): Promise<Result<DependencyRecord>> {
  const allowed = await requirePermission(ports.memberships, command.organizationId, command.actorId, "edit");
  if (!allowed.ok) return allowed;

  if (command.blockerId === command.blockedId) {
    return fail("self_dependency", "A task cannot depend on itself");
  }
  if (!(await bothInOrganization(ports, command.organizationId, command.blockerId, command.blockedId))) {
    return fail("tasks_not_in_organization", "Both tasks must belong to this organization");
  }

  return ports.dependencies.commitLink(command.organizationId, (edges) =>
    planTaskDependency(edges, command.blockerId, command.blockedId)
  );
}

export async function unlinkTasks(ports: WorkPorts, command: TaskLinkCommand): Promise<Result<{ ok: true }>> {
  const allowed = await requirePermission(ports.memberships, command.organizationId, command.actorId, "edit");
  if (!allowed.ok) return allowed;

  if (!(await bothInOrganization(ports, command.organizationId, command.blockerId, command.blockedId))) {
    return fail("task_not_found", "Not found");
  }
  await ports.dependencies.unlink({ blockerId: command.blockerId, blockedId: command.blockedId });
  return ok({ ok: true });
}
