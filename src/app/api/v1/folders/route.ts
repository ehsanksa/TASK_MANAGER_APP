import { prisma } from "@/lib/prisma";
import { apiError, authorizeApiKey, finish } from "@/lib/api-keys";
import { activeFolderWhere, activeSpaceWhere, clampLimit, slicePage, toPublicFolder } from "@/lib/public-resources";

export async function GET(request: Request) {
  const access = await authorizeApiKey(request, "structure:read");
  if ("error" in access) return access.error;

  const { searchParams } = new URL(request.url);
  const limit = clampLimit(searchParams.get("limit"));
  const cursor = searchParams.get("cursor");
  const spaceId = searchParams.get("spaceId");

  if (spaceId) {
    const space = await prisma.space.findFirst({
      where: { id: spaceId, ...activeSpaceWhere(access.key.organizationId) },
      select: { id: true },
    });
    if (!space) return finish(access, request, 404, apiError("Space not found", "not_found"));
  }

  const rows = await prisma.folder.findMany({
    where: {
      ...activeFolderWhere(access.key.organizationId),
      ...(spaceId ? { spaceId } : {}),
      ...(cursor ? { id: { gt: cursor } } : {}),
    },
    orderBy: { id: "asc" },
    take: limit + 1,
  });
  const { page, nextCursor } = slicePage(rows, limit);
  return finish(access, request, 200, {
    folders: page.map(toPublicFolder),
    nextCursor,
  });
}
