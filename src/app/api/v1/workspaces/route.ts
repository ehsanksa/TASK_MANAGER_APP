import { prisma } from "@/lib/prisma";
import { authorizeApiKey, finish } from "@/lib/api-keys";
import { activeWorkspaceWhere, clampLimit, slicePage, toPublicWorkspace } from "@/lib/public-resources";

export async function GET(request: Request) {
  const access = await authorizeApiKey(request, "structure:read");
  if ("error" in access) return access.error;

  const { searchParams } = new URL(request.url);
  const limit = clampLimit(searchParams.get("limit"));
  const cursor = searchParams.get("cursor");

  const rows = await prisma.workspace.findMany({
    where: {
      ...activeWorkspaceWhere(access.key.organizationId),
      ...(cursor ? { id: { gt: cursor } } : {}),
    },
    orderBy: { id: "asc" },
    take: limit + 1,
  });
  const { page, nextCursor } = slicePage(rows, limit);
  return finish(access, request, 200, {
    workspaces: page.map(toPublicWorkspace),
    nextCursor,
  });
}
