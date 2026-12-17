import type { PrismaClient } from "@prisma/client";
import type { GoalStore } from "@/application/work/ports";

export function createPrismaGoalStore(db: PrismaClient): GoalStore {
  return {
    find(organizationId, goalId, archived) {
      return db.goal.findFirst({ where: { id: goalId, organizationId, archived } });
    },
    save(goalId, change) {
      return db.goal.update({ where: { id: goalId }, data: change });
    },
  };
}
