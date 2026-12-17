import type { PrismaClient } from "@prisma/client";
import { ok, type Result } from "@/domain/shared/result";
import type { TaskEdge } from "@/domain/work/task-dependency";
import type { DependencyRecord, DependencyStore } from "@/application/work/ports";

function edgesInOrganization(organizationId: string) {
  return {
    blocker: {
      list: {
        OR: [
          { folder: { space: { workspace: { organizationId } } } },
          { space: { workspace: { organizationId } } },
        ],
      },
    },
  };
}

export function createPrismaDependencyStore(db: PrismaClient): DependencyStore {
  return {
    async commitLink(organizationId, plan) {
      return db.$transaction(async (tx) => {
        const edges = await tx.taskDependency.findMany({
          where: edgesInOrganization(organizationId),
          select: { blockerId: true, blockedId: true },
        });
        const planned = plan(edges);
        if (!planned.ok) return planned;
        const row = await tx.taskDependency.upsert({
          where: {
            blockerId_blockedId: { blockerId: planned.value.blockerId, blockedId: planned.value.blockedId },
          },
          update: {},
          create: { blockerId: planned.value.blockerId, blockedId: planned.value.blockedId },
        });
        const saved: Result<DependencyRecord> = ok({
          id: row.id,
          blockerId: row.blockerId,
          blockedId: row.blockedId,
        });
        return saved;
      });
    },
    async unlink(edge: TaskEdge) {
      await db.taskDependency.deleteMany({
        where: { blockerId: edge.blockerId, blockedId: edge.blockedId },
      });
    },
  };
}
