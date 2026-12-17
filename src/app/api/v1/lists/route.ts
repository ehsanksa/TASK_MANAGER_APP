import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { apiError, authorizeApiKey, finish } from "@/lib/api-keys";
import {
  activeFolderWhere,
  activeListWhere,
  activeSpaceWhere,
  clampLimit,
  listInclude,
  slicePage,
  toPublicList,
} from "@/lib/public-resources";

export async function GET(request: Request) {
  const access = await authorizeApiKey(request, "structure:read");
  if ("error" in access) return access.error;

  const { searchParams } = new URL(request.url);
  const limit = clampLimit(searchParams.get("limit"));
  const cursor = searchParams.get("cursor");
  const spaceId = searchParams.get("spaceId");
  const folderId = searchParams.get("folderId");
  const orgId = access.key.organizationId;

  const filters: Prisma.ListWhereInput[] = [activeListWhere(orgId)];
  if (cursor) filters.push({ id: { gt: cursor } });

  if (folderId) {
    const folder = await prisma.folder.findFirst({
      where: { id: folderId, ...activeFolderWhere(orgId) },
      select: { id: true, spaceId: true },
    });
    if (!folder) return finish(access, request, 404, apiError("Folder not found", "not_found"));
    if (spaceId && folder.spaceId !== spaceId) {
      return finish(access, request, 400, apiError("Folder does not belong to that space", "bad_request"));
    }
    filters.push({ folderId });
  } else if (spaceId) {
    const space = await prisma.space.findFirst({
      where: { id: spaceId, ...activeSpaceWhere(orgId) },
      select: { id: true },
    });
    if (!space) return finish(access, request, 404, apiError("Space not found", "not_found"));
    filters.push({ OR: [{ spaceId, folderId: null }, { folder: { spaceId } }] });
  }

  const rows = await prisma.list.findMany({
    where: { AND: filters },
    include: listInclude,
    orderBy: { id: "asc" },
    take: limit + 1,
  });
  const { page, nextCursor } = slicePage(rows, limit);
  return finish(access, request, 200, {
    lists: page.map(toPublicList),
    nextCursor,
  });
}
