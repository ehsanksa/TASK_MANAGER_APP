import { prisma } from "@/lib/prisma";
import { apiError, authorizeApiKey, finish } from "@/lib/api-keys";
import { activeSpaceWhere, activeWorkspaceWhere, clampLimit, slicePage, toPublicSpace } from "@/lib/public-resources";

export async function GET(request: Request) {
  const access = await authorizeApiKey(request, "structure:read");
  if ("error" in access) return access.error;

  const { searchParams } = new URL(request.url);
  const limit = clampLimit(searchParams.get("limit"));
  const cursor = searchParams.get("cursor");
  const workspaceId = searchParams.get("workspaceId");

  if (workspaceId) {
    const workspace = await prisma.workspace.findFirst({
      where: { id: workspaceId, ...activeWorkspaceWhere(access.key.organizationId) },
      select: { id: true },
    });
    if (!workspace) return finish(access, request, 404, apiError("Workspace not found", "not_found"));
  }

  const rows = await prisma.space.findMany({
    where: {
      ...activeSpaceWhere(access.key.organizationId),
      ...(workspaceId ? { workspaceId } : {}),
      ...(cursor ? { id: { gt: cursor } } : {}),
    },
    orderBy: { id: "asc" },
    take: limit + 1,
  });
  const { page, nextCursor } = slicePage(rows, limit);
  return finish(access, request, 200, {
    spaces: page.map(toPublicSpace),
    nextCursor,
  });
}
