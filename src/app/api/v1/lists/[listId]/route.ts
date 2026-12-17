import { prisma } from "@/lib/prisma";
import { apiError, authorizeApiKey, finish } from "@/lib/api-keys";
import { activeListWhere, listInclude, toPublicList } from "@/lib/public-resources";

type RouteContext = { params: Promise<{ listId: string }> };

export async function GET(request: Request, context: RouteContext) {
  const access = await authorizeApiKey(request, "structure:read");
  if ("error" in access) return access.error;

  const { listId } = await context.params;
  const list = await prisma.list.findFirst({
    where: { id: listId, ...activeListWhere(access.key.organizationId) },
    include: listInclude,
  });
  if (!list) return finish(access, request, 404, apiError("List not found", "not_found"));
  return finish(access, request, 200, { list: toPublicList(list) });
}
