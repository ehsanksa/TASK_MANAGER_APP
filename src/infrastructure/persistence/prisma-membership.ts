import type { PrismaClient } from "@prisma/client";
import type { Role } from "@/domain/identity/role";
import type { MembershipReader } from "@/application/work/ports";

export function createPrismaMembershipReader(db: PrismaClient): MembershipReader {
  return {
    async findRole(organizationId, userId) {
      const membership = await db.membership.findUnique({
        where: { userId_organizationId: { userId, organizationId } },
        select: { role: true },
      });
      return (membership?.role ?? null) as Role | null;
    },
    async allAreMembers(organizationId, userIds) {
      const unique = [...new Set(userIds)];
      if (!unique.length) return true;
      const count = await db.membership.count({
        where: { organizationId, userId: { in: unique } },
      });
      return count === unique.length;
    },
  };
}
