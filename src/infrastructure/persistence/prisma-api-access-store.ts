import type { PrismaClient } from "@prisma/client";
import type { ApiAccessStore } from "@/application/access/api-access-store";

export function createPrismaApiAccessStore(db: PrismaClient): ApiAccessStore {
  return {
    async findByHash(hash) {
      const key = await db.apiKey.findUnique({ where: { keyHash: hash } });
      if (!key) return null;
      return {
        id: key.id,
        organizationId: key.organizationId,
        createdById: key.createdById,
        scopes: key.scopes,
        name: key.name,
        prefix: key.prefix,
        revokedAt: key.revokedAt,
      };
    },
    async touch(apiKeyId, at) {
      await db.apiKey.update({ where: { id: apiKeyId }, data: { lastUsedAt: at } });
    },
    async consume(input) {
      const since = new Date(input.at.getTime() - input.windowMs);
      return db.$transaction(async (tx) => {
        const recent = await tx.apiRequestLog.count({
          where: { apiKeyId: input.apiKeyId, createdAt: { gte: since } },
        });
        if (recent >= input.limit) {
          await tx.apiRequestLog.create({
            data: {
              apiKeyId: input.apiKeyId,
              method: input.method,
              path: input.path,
              status: 429,
              createdAt: input.at,
            },
          });
          return { recent, allowed: false, reservationId: null };
        }
        const row = await tx.apiRequestLog.create({
          data: {
            apiKeyId: input.apiKeyId,
            method: input.method,
            path: input.path,
            status: 0,
            createdAt: input.at,
          },
        });
        return { recent, allowed: true, reservationId: row.id };
      });
    },
    async complete(reservationId, status) {
      await db.apiRequestLog.update({ where: { id: reservationId }, data: { status } });
    },
  };
}
