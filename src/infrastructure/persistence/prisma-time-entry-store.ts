import type { PrismaClient } from "@prisma/client";
import type { TimeEntryStore } from "@/application/work/ports";

export function createPrismaTimeEntryStore(db: PrismaClient): TimeEntryStore {
  return {
    insert(input) {
      return db.timeEntry.create({ data: input });
    },
  };
}
