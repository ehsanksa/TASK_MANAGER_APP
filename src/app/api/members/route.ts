import { NextRequest, NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { publicUserSelect } from "@/lib/hierarchy";
import { requireOrgMembership } from "@/lib/api-helpers";
import { grantOrInvite } from "@/lib/invites";
import { hasRoleAtLeast } from "@/lib/permissions";
import { writeAudit } from "@/lib/audit";

export async function GET(request: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const orgId = request.nextUrl.searchParams.get("orgId");
  if (!orgId) return NextResponse.json({ error: "orgId required" }, { status: 400 });

  const membership = await prisma.membership.findUnique({
    where: { userId_organizationId: { userId: session.user.id, organizationId: orgId } },
  });
  if (!membership) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const members = await prisma.membership.findMany({
    where: { organizationId: orgId },
    include: {
      user: { select: publicUserSelect },
    },
    orderBy: { createdAt: "asc" },
  });

  return NextResponse.json(
    members.map((m) => ({
      ...m.user,
      role: m.role,
      membershipId: m.id,
    }))
  );
}

const inviteSchema = z.object({
  orgId: z.string().min(1),
  email: z.string().email(),
  role: z.nativeEnum(Role).optional(),
});

const roleSchema = z.object({
  membershipId: z.string().min(1),
  role: z.nativeEnum(Role),
});

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  const parsed = inviteSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "A valid email is required" }, { status: 400 });
  }

  const access = await requireOrgMembership(parsed.data.orgId, "manage");
  if ("error" in access && access.error) return access.error;
  if (!access.role || !access.session?.user?.id) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const role = parsed.data.role ?? Role.MEMBER;
  if (role === Role.SUPER_ADMIN || !hasRoleAtLeast(access.role, role)) {
    return NextResponse.json({ error: "You cannot assign that role" }, { status: 403 });
  }

  const org = await prisma.organization.findUnique({ where: { id: parsed.data.orgId } });
  if (!org) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const result = await grantOrInvite({
    organizationId: org.id,
    email: parsed.data.email,
    role,
    actorId: access.session.user.id,
    orgName: org.name,
  });

  if (result.status === "self") {
    return NextResponse.json({ error: "You are already in this organization" }, { status: 400 });
  }
  if (result.status === "already") {
    return NextResponse.json({ error: "That person is already a member" }, { status: 409 });
  }

  await writeAudit({
    organizationId: org.id,
    actorId: access.session.user.id,
    action: result.status === "invited" ? "member.invited" : "member.joined",
    targetType: "member",
    targetId: "userId" in result ? result.userId : null,
    metadata: { email: parsed.data.email.toLowerCase(), role },
  });

  return NextResponse.json(result, { status: 201 });
}

export async function PATCH(request: NextRequest) {
  const body = await request.json().catch(() => null);
  const parsed = roleSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid role change" }, { status: 400 });
  }

  const membership = await prisma.membership.findUnique({
    where: { id: parsed.data.membershipId },
    include: { organization: true },
  });
  if (!membership) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const access = await requireOrgMembership(membership.organizationId, "manage");
  if ("error" in access && access.error) return access.error;
  if (!access.role || !access.session?.user?.id) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  if (parsed.data.role === Role.SUPER_ADMIN || !hasRoleAtLeast(access.role, parsed.data.role)) {
    return NextResponse.json({ error: "You cannot assign that role" }, { status: 403 });
  }
  if (!hasRoleAtLeast(access.role, membership.role) && membership.userId !== access.session.user.id) {
    return NextResponse.json({ error: "You cannot change that member" }, { status: 403 });
  }

  if (membership.role === Role.ORG_OWNER && parsed.data.role !== Role.ORG_OWNER) {
    const owners = await prisma.membership.count({
      where: { organizationId: membership.organizationId, role: Role.ORG_OWNER },
    });
    if (owners <= 1) {
      return NextResponse.json({ error: "The organization needs at least one owner" }, { status: 400 });
    }
  }

  const updated = await prisma.membership.update({
    where: { id: membership.id },
    data: { role: parsed.data.role },
    include: { user: { select: publicUserSelect } },
  });
  if (membership.role !== parsed.data.role) {
    await writeAudit({
      organizationId: membership.organizationId,
      actorId: access.session.user.id,
      action: "member.role_changed",
      targetType: "membership",
      targetId: membership.id,
      metadata: { userId: membership.userId, from: membership.role, to: parsed.data.role },
    });
  }
  return NextResponse.json({
    ...updated.user,
    role: updated.role,
    membershipId: updated.id,
  });
}
