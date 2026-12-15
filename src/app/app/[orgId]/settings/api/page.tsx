import { requireOrgAccess } from "@/lib/session";
import { can } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { parseScopes } from "@/lib/api-keys";
import { ApiKeysPanel } from "@/components/settings/api-keys-panel";

export default async function ApiSettingsPage({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params;
  const { role } = await requireOrgAccess(orgId);
  const canManage = can(role, "manage");
  const keys = canManage
    ? await prisma.apiKey.findMany({
        where: { organizationId: orgId },
        orderBy: { createdAt: "desc" },
      })
    : [];

  return (
    <div className="animate-fade-in space-y-4">
      <div>
        <h2 className="text-xl font-semibold">API</h2>
        <p className="text-sm text-muted-foreground">
          Keys authenticate <span className="font-mono">/api/v1</span> with a bearer token. The secret is shown once and only its hash is stored.
        </p>
      </div>
      {canManage ? (
        <ApiKeysPanel
          orgId={orgId}
          initialKeys={keys.map((key) => ({
            id: key.id,
            name: key.name,
            prefix: key.prefix,
            scopes: parseScopes(key.scopes),
            createdAt: key.createdAt.toISOString(),
            lastUsedAt: key.lastUsedAt?.toISOString() ?? null,
            revokedAt: key.revokedAt?.toISOString() ?? null,
          }))}
        />
      ) : (
        <p className="text-sm text-muted-foreground">Workspace admins and above can create API keys.</p>
      )}
    </div>
  );
}
