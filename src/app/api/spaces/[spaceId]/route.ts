import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getOrgIdFromSpace } from "@/lib/api-helpers";
import { authorizeHierarchy, hierarchyPatchSchema } from "@/lib/hierarchy-update";

type RouteContext = { params: Promise<{ spaceId: string }> };

export async function PATCH(request: Request, context: RouteContext) {
  const { spaceId } = await context.params;
  const orgId = await getOrgIdFromSpace(spaceId);
  const body = await request.json().catch(() => null);
  const parsed = hierarchyPatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid input" }, { status: 400 });
  }

  const access = await authorizeHierarchy(orgId, parsed.data);
  if ("error" in access) return access.error;

  const space = await prisma.space.update({
    where: { id: spaceId },
    data: {
      ...(parsed.data.name !== undefined ? { name: parsed.data.name } : {}),
      ...(parsed.data.description !== undefined ? { description: parsed.data.description } : {}),
      ...(parsed.data.color !== undefined ? { color: parsed.data.color } : {}),
      ...(parsed.data.archived !== undefined ? { archived: parsed.data.archived } : {}),
    },
  });
  return NextResponse.json(space);
}
