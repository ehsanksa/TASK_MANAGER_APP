import { Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export function parseEmails(value: unknown): string[] {
  const raw = Array.isArray(value) ? value.join("\n") : String(value ?? "");
  const emails = raw
    .split(/[\s,;]+/)
    .map((part) => part.trim().toLowerCase())
    .filter((email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email));
  return [...new Set(emails)];
}

export async function acceptInvitations(userId: string, email: string) {
  const invites = await prisma.invitation.findMany({
    where: { email: email.toLowerCase() },
  });
  if (!invites.length) return 0;

  for (const invite of invites) {
    await prisma.membership.upsert({
      where: {
        userId_organizationId: {
          userId,
          organizationId: invite.organizationId,
        },
      },
      update: {},
      create: {
        userId,
        organizationId: invite.organizationId,
        role: invite.role,
      },
    });
  }

  await prisma.invitation.deleteMany({ where: { email: email.toLowerCase() } });
  return invites.length;
}

export async function grantOrInvite(options: {
  organizationId: string;
  email: string;
  role: Role;
  actorId: string;
  orgName: string;
}) {
  const email = options.email.toLowerCase();
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    if (existing.id === options.actorId) {
      return { status: "self" as const };
    }
    const membership = await prisma.membership.findUnique({
      where: {
        userId_organizationId: {
          userId: existing.id,
          organizationId: options.organizationId,
        },
      },
    });
    if (membership) return { status: "already" as const, userId: existing.id };

    await prisma.membership.create({
      data: {
        userId: existing.id,
        organizationId: options.organizationId,
        role: options.role,
      },
    });
    await prisma.invitation.deleteMany({
      where: { email, organizationId: options.organizationId },
    });
    await prisma.notification.create({
      data: {
        userId: existing.id,
        orgId: options.organizationId,
        type: "GENERAL",
        title: `Added to ${options.orgName}`,
        body: "You now have access to this organization.",
        link: `/app/${options.organizationId}/home`,
      },
    });
    return { status: "joined" as const, userId: existing.id };
  }

  await prisma.invitation.upsert({
    where: {
      email_organizationId: { email, organizationId: options.organizationId },
    },
    update: { role: options.role },
    create: {
      email,
      organizationId: options.organizationId,
      role: options.role,
    },
  });
  return { status: "invited" as const };
}
