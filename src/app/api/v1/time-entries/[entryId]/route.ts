import { prisma } from "@/lib/prisma";
import { apiError, authorizeApiKey, finish } from "@/lib/api-keys";
import { writeAudit } from "@/lib/audit";
import { toPublicTimeEntry } from "@/lib/public-resources";

type RouteContext = { params: Promise<{ entryId: string }> };

export async function GET(request: Request, context: RouteContext) {
  const access = await authorizeApiKey(request, "time:read");
  if ("error" in access) return access.error;
  const { entryId } = await context.params;
  const entry = await prisma.timeEntry.findFirst({
    where: { id: entryId, organizationId: access.key.organizationId },
  });
  if (!entry) return finish(access, request, 404, apiError("Time entry not found", "not_found"));
  return finish(access, request, 200, { timeEntry: toPublicTimeEntry(entry) });
}

export async function DELETE(request: Request, context: RouteContext) {
  const access = await authorizeApiKey(request, "time:write");
  if ("error" in access) return access.error;
  const { entryId } = await context.params;
  const entry = await prisma.timeEntry.findFirst({
    where: { id: entryId, organizationId: access.key.organizationId },
  });
  if (!entry) return finish(access, request, 404, apiError("Time entry not found", "not_found"));

  await prisma.timeEntry.delete({ where: { id: entry.id } });
  await writeAudit({
    organizationId: access.key.organizationId,
    actorId: access.key.createdById,
    action: "time_entry.deleted",
    targetType: "time_entry",
    targetId: entry.id,
    metadata: { apiKeyId: access.key.id, userId: entry.userId, minutes: entry.minutes },
  });
  return finish(access, request, 200, { deleted: true });
}
