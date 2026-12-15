import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireOrgMembership } from "@/lib/api-helpers";

const patchSchema = z.object({
  name: z.string().trim().min(1).max(80).optional(),
  description: z.string().max(500).nullable().optional(),
});

const memberSchema = z.object({
  userId: z.string().min(1),
});

type RouteContext = { params: Promise<{ teamId: string }> };

async function loadTeam(teamId: string) {
  return prisma.team.findUnique({ where: { id: teamId } });
}

export async function PATCH(request: Request, context: RouteContext) {
  const { teamId } = await context.params;
  const team = await loadTeam(teamId);
  if (!team) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const access = await requireOrgMembership(team.organizationId, "manage");
  if ("error" in access) return access.error;

  const body = await request.json().catch(() => null);
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid team" }, { status: 400 });
  }

  const updated = await prisma.team.update({
    where: { id: teamId },
    data: {
      ...(parsed.data.name !== undefined ? { name: parsed.data.name } : {}),
      ...(parsed.data.description !== undefined ? { description: parsed.data.description } : {}),
    },
  });
  return NextResponse.json(updated);
}

export async function DELETE(_request: Request, context: RouteContext) {
  const { teamId } = await context.params;
  const team = await loadTeam(teamId);
  if (!team) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const access = await requireOrgMembership(team.organizationId, "manage");
  if ("error" in access) return access.error;

  await prisma.team.delete({ where: { id: teamId } });
  return NextResponse.json({ ok: true });
}

export async function POST(request: Request, context: RouteContext) {
  const { teamId } = await context.params;
  const team = await loadTeam(teamId);
  if (!team) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const access = await requireOrgMembership(team.organizationId, "manage");
  if ("error" in access) return access.error;

  const body = await request.json().catch(() => null);
  const parsed = memberSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "userId required" }, { status: 400 });
  }

  const membership = await prisma.membership.findUnique({
    where: {
      userId_organizationId: {
        userId: parsed.data.userId,
        organizationId: team.organizationId,
      },
    },
  });
  if (!membership) return NextResponse.json({ error: "User is not in this organization" }, { status: 400 });

  const member = await prisma.teamMember.upsert({
    where: { teamId_userId: { teamId, userId: parsed.data.userId } },
    update: {},
    create: { teamId, userId: parsed.data.userId, role: "member" },
  });
  return NextResponse.json(member, { status: 201 });
}
