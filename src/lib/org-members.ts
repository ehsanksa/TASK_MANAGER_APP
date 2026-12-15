import { prisma } from "@/lib/prisma";

export async function assigneesBelongToOrg(orgId: string, userIds: string[]) {
  const unique = [...new Set(userIds)];
  if (!unique.length) return true;
  const count = await prisma.membership.count({
    where: { organizationId: orgId, userId: { in: unique } },
  });
  return count === unique.length;
}
