import { prisma } from "@/lib/prisma";
import { authorizeApiKey, finish } from "@/lib/api-keys";
import { clampLimit, slicePage, toPublicMember } from "@/lib/public-resources";

export async function GET(request: Request) {
  const access = await authorizeApiKey(request, "members:read");
  if ("error" in access) return access.error;

  const { searchParams } = new URL(request.url);
  const limit = clampLimit(searchParams.get("limit"));
  const cursor = searchParams.get("cursor");

  const rows = await prisma.membership.findMany({
    where: {
      organizationId: access.key.organizationId,
      ...(cursor ? { userId: { gt: cursor } } : {}),
    },
    include: {
      user: { select: { id: true, name: true, email: true, image: true, jobTitle: true } },
    },
    orderBy: { userId: "asc" },
    take: limit + 1,
  });

  const { page, nextCursor } = slicePage(rows.map((row) => ({ ...row, id: row.userId })), limit);
  return finish(access, request, 200, {
    members: page.map(toPublicMember),
    nextCursor,
  });
}
