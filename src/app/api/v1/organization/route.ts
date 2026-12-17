import { prisma } from "@/lib/prisma";
import { apiError, authorizeApiKey, finish } from "@/lib/api-keys";
import { toPublicOrganization } from "@/lib/public-resources";

export async function GET(request: Request) {
  const access = await authorizeApiKey(request);
  if ("error" in access) return access.error;

  const organization = await prisma.organization.findUnique({
    where: { id: access.key.organizationId },
  });
  if (!organization) {
    return finish(access, request, 404, apiError("Organization not found", "not_found"));
  }

  return finish(access, request, 200, { organization: toPublicOrganization(organization) });
}
