import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireOrgMembership } from "@/lib/api-helpers";

const schema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  description: z.string().max(2000).nullable().optional(),
  size: z.string().max(40).nullable().optional(),
  brandColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
});

type RouteContext = { params: Promise<{ orgId: string }> };

export async function PATCH(request: Request, context: RouteContext) {
  const { orgId } = await context.params;
  const access = await requireOrgMembership(orgId, "manage");
  if ("error" in access) return access.error;

  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid input" }, { status: 400 });
  }

  const org = await prisma.organization.update({
    where: { id: orgId },
    data: {
      ...(parsed.data.name !== undefined ? { name: parsed.data.name } : {}),
      ...(parsed.data.description !== undefined ? { description: parsed.data.description } : {}),
      ...(parsed.data.size !== undefined ? { size: parsed.data.size } : {}),
      ...(parsed.data.brandColor !== undefined ? { brandColor: parsed.data.brandColor } : {}),
    },
  });
  return NextResponse.json({
    id: org.id,
    name: org.name,
    slug: org.slug,
    description: org.description,
    size: org.size,
    brandColor: org.brandColor,
  });
}
