import { requireOrgAccess } from "@/lib/session";
import { can } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";

function describe(action: string, metadata: string) {
  let parsed: Record<string, unknown> = {};
  try {
    parsed = JSON.parse(metadata) as Record<string, unknown>;
  } catch {
    parsed = {};
  }
  if (action === "api_key.created") return `Created key ${String(parsed.name ?? "")}`.trim();
  if (action === "api_key.revoked") return `Revoked key ${String(parsed.name ?? "")}`.trim();
  if (action === "member.role_changed") return `Role ${String(parsed.from ?? "")} to ${String(parsed.to ?? "")}`;
  if (action === "member.invited" || action === "member.joined") return String(parsed.email ?? action);
  if (action === "task.created" || action === "task.updated") return String(parsed.title ?? action);
  if (action === "password.reset") return "Password changed and older sign-ins were ended";
  return action;
}

export default async function AuditSettingsPage({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params;
  const { role } = await requireOrgAccess(orgId);
  const canManage = can(role, "manage");
  const events = canManage
    ? await prisma.auditEvent.findMany({
        where: { organizationId: orgId },
        orderBy: { createdAt: "desc" },
        take: 100,
        include: { actor: { select: { name: true, email: true } } },
      })
    : [];

  return (
    <div className="animate-fade-in space-y-4">
      <div>
        <h2 className="text-xl font-semibold">Audit log</h2>
        <p className="text-sm text-muted-foreground">
          Security and API changes for this organization. Task comments stay on the task activity feed.
        </p>
      </div>
      {canManage ? (
        <div className="overflow-auto rounded-lg border border-border bg-card">
          <table className="min-w-full text-sm">
            <thead className="bg-muted/40 text-left text-xs uppercase text-muted-foreground">
              <tr>
                <th className="px-3 py-2">When</th>
                <th className="px-3 py-2">Who</th>
                <th className="px-3 py-2">Action</th>
                <th className="px-3 py-2">Detail</th>
              </tr>
            </thead>
            <tbody>
              {events.length ? (
                events.map((event) => (
                  <tr key={event.id} className="border-t border-border">
                    <td className="whitespace-nowrap px-3 py-2 text-muted-foreground">
                      {event.createdAt.toLocaleString()}
                    </td>
                    <td className="px-3 py-2">{event.actor?.name || event.actor?.email || "System"}</td>
                    <td className="px-3 py-2 font-mono text-xs">{event.action}</td>
                    <td className="px-3 py-2">{describe(event.action, event.metadata)}</td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={4} className="px-3 py-6 text-muted-foreground">
                    No audit events yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">Workspace admins and above can read the audit log.</p>
      )}
    </div>
  );
}
