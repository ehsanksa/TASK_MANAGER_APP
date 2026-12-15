import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { authorizeHierarchy, hierarchyPatchSchema } from "@/lib/hierarchy-update";

type RouteContext = { params: Promise<{ folderId: string }> };

async function folderOrgId(folderId: string) {
  const folder = await prisma.folder.findUnique({
    where: { id: folderId },
    include: { space: { include: { workspace: true } } },
  });
  return folder?.space.workspace.organizationId ?? null;
}

export async function PATCH(request: Request, context: RouteContext) {
  const { folderId } = await context.params;
  const orgId = await folderOrgId(folderId);
  const body = await request.json().catch(() => null);
  const parsed = hierarchyPatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid input" }, { status: 400 });
  }

  const access = await authorizeHierarchy(orgId, parsed.data);
  if ("error" in access) return access.error;

  const folder = await prisma.folder.update({
    where: { id: folderId },
    data: {
      ...(parsed.data.name !== undefined ? { name: parsed.data.name } : {}),
      ...(parsed.data.description !== undefined ? { description: parsed.data.description } : {}),
      ...(parsed.data.color !== undefined ? { color: parsed.data.color } : {}),
      ...(parsed.data.archived !== undefined ? { archived: parsed.data.archived } : {}),
    },
  });
  return NextResponse.json(folder);
}
