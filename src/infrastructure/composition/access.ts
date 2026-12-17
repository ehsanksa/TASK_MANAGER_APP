import type { PrismaClient } from "@prisma/client";
import { decideApiAccess } from "@/application/access/decide-api-access";
import type { ApiAccessRequest } from "@/application/access/api-access-store";
import { createPrismaApiAccessStore } from "@/infrastructure/persistence/prisma-api-access-store";
import { hashApiKey } from "@/infrastructure/security/api-key-codec";
import { prisma } from "@/lib/prisma";

export function createApiAccess(db: PrismaClient) {
  const store = createPrismaApiAccessStore(db);
  return {
    decide(request: ApiAccessRequest) {
      return decideApiAccess(store, hashApiKey, request);
    },
  };
}

export const apiAccess = createApiAccess(prisma);
