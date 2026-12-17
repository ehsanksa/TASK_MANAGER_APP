import type { PrismaClient } from "@prisma/client";
import type { Clock, WorkPorts } from "@/application/work/ports";
import { createPrismaDependencyStore } from "@/infrastructure/persistence/prisma-dependency-store";
import { createPrismaGoalStore } from "@/infrastructure/persistence/prisma-goal-store";
import { createPrismaMembershipReader } from "@/infrastructure/persistence/prisma-membership";
import { createPrismaTaskStore } from "@/infrastructure/persistence/prisma-task-store";
import { createPrismaTimeEntryStore } from "@/infrastructure/persistence/prisma-time-entry-store";
import { createPrismaWorkCatalog } from "@/infrastructure/persistence/prisma-work-catalog";

const systemClock: Clock = { now: () => new Date() };

export function createWorkPorts(db: PrismaClient, clock: Clock = systemClock): WorkPorts {
  return {
    clock,
    memberships: createPrismaMembershipReader(db),
    catalog: createPrismaWorkCatalog(db),
    tasks: createPrismaTaskStore(db),
    timeEntries: createPrismaTimeEntryStore(db),
    goals: createPrismaGoalStore(db),
    dependencies: createPrismaDependencyStore(db),
  };
}
