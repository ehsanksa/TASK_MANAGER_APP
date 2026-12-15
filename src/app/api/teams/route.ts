import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireOrgMembership } from "@/lib/api-helpers";

const schema = z.object({
  orgId: z.string().min(1),
  name: z.string().trim().min(1).max(80),
  description: z.string().max(500).optional().nullable(),
});

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid team" }, { status: 400 });
  }

  const access = await requireOrgMembership(parsed.data.orgId, "manage");
  if ("error" in access) return access.error;

  const team = await prisma.team.create({
    data: {
      organizationId: parsed.data.orgId,
      name: parsed.data.name,
      description: parsed.data.description || null,
      members: {
        create: { userId: access.session.user.id, role: "lead" },
      },
    },
    include: { members: true },
  });
  return NextResponse.json(team, { status: 201 });
}
