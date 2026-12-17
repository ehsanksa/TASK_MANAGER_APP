import Link from "next/link";
import { requireOrgAccess } from "@/lib/session";
import { can } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { parseScopes } from "@/lib/api-keys";
import { API_RATE_LIMIT } from "@/lib/api-scopes";
import { ApiKeysPanel } from "@/components/settings/api-keys-panel";

export default async function ApiSettingsPage({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params;
  const { role } = await requireOrgAccess(orgId);
  const canManage = can(role, "manage");
  const dayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const [keys, usage] = canManage
    ? await Promise.all([
        prisma.apiKey.findMany({
          where: { organizationId: orgId },
          orderBy: { createdAt: "desc" },
        }),
        prisma.apiRequestLog.groupBy({
          by: ["apiKeyId"],
          where: { createdAt: { gte: dayAgo }, apiKey: { organizationId: orgId } },
          _count: { _all: true },
        }),
      ])
    : [[], []];
  const requestsLast24h = new Map(usage.map((row) => [row.apiKeyId, row._count._all]));

  return (
    <div className="animate-fade-in space-y-4">
      <div>
        <h2 className="text-xl font-semibold">API</h2>
        <p className="text-sm text-muted-foreground">
          Other applications call <span className="font-mono">/api/v1</span> with{" "}
          <span className="font-mono">Authorization: Bearer &lt;key&gt;</span>. Each key allows {API_RATE_LIMIT} requests
          per minute. The secret is shown once and only its hash is stored.{" "}
          <Link href="/docs" className="text-primary hover:underline">
            Read the API reference
          </Link>
          .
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
            requestsLast24h: requestsLast24h.get(key.id) ?? 0,
          }))}
        />
      ) : (
        <p className="text-sm text-muted-foreground">Workspace admins and above can create API keys.</p>
      )}
    </div>
  );
}
