import { redirect } from "next/navigation";
import { Role } from "@prisma/client";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function requireSession() {
  const session = await auth();
  if (!session?.user?.id) redirect("/auth/login");
  return session;
}

export async function requireOrgAccess(orgId: string) {
  const session = await requireSession();
  const membership = await prisma.membership.findUnique({
    where: {
      userId_organizationId: {
        userId: session.user.id,
        organizationId: orgId,
      },
    },
    include: {
      organization: true,
      user: {
        select: {
          id: true,
          name: true,
          email: true,
          image: true,
          jobTitle: true,
          bio: true,
          theme: true,
          density: true,
        },
      },
    },
  });
  if (!membership) redirect("/auth/login");
  return { session, membership, role: membership.role as Role, org: membership.organization };
}

export async function getUserMemberships(userId: string) {
  return prisma.membership.findMany({
    where: { userId },
    include: { organization: true },
    orderBy: { createdAt: "asc" },
  });
}
