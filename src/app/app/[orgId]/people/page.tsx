import { requireOrgAccess } from "@/lib/session";
import { publicUserSelect } from "@/lib/hierarchy";
import { prisma } from "@/lib/prisma";
import { can, roleLabel } from "@/lib/permissions";
import { initials } from "@/lib/utils";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { TeamsPanel } from "@/components/settings/teams-panel";

export default async function PeoplePage({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params;
  const { role } = await requireOrgAccess(orgId);

  const members = await prisma.membership.findMany({
    where: { organizationId: orgId },
    include: { user: { select: publicUserSelect } },
    orderBy: { createdAt: "asc" },
  });

  const teams = await prisma.team.findMany({
    where: { organizationId: orgId },
    include: { members: true },
  });

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-4 md:p-6 animate-fade-in">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">People & Teams</h1>
        <p className="text-sm text-muted-foreground">Employee directory and team membership for this organization.</p>
      </div>

      <section>
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted-foreground">Members</h2>
        <div className="overflow-hidden rounded-lg border border-border bg-card">
          <table className="min-w-full text-sm">
            <thead className="bg-muted/50 text-left text-xs uppercase text-muted-foreground">
              <tr>
                <th className="px-3 py-2">Person</th>
                <th className="px-3 py-2">Title</th>
                <th className="px-3 py-2">Role</th>
                <th className="px-3 py-2">Email</th>
              </tr>
            </thead>
            <tbody>
              {members.map((member) => (
                <tr key={member.id} className="border-t border-border">
                  <td className="px-3 py-2">
                    <div className="flex items-center gap-2">
                      <Avatar className="h-8 w-8">
                        <AvatarImage src={member.user.image ?? undefined} />
                        <AvatarFallback>{initials(member.user.name)}</AvatarFallback>
                      </Avatar>
                      <span className="font-medium">{member.user.name}</span>
                    </div>
                  </td>
                  <td className="px-3 py-2 text-muted-foreground">{member.user.jobTitle || "—"}</td>
                  <td className="px-3 py-2">{roleLabel(member.role)}</td>
                  <td className="px-3 py-2 text-muted-foreground">{member.user.email}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted-foreground">Teams</h2>
        <TeamsPanel
          orgId={orgId}
          canManage={can(role, "manage")}
          people={members.map((member) => ({ id: member.user.id, name: member.user.name }))}
          teams={teams.map((team) => ({
            id: team.id,
            name: team.name,
            description: team.description,
            memberIds: team.members.map((member) => member.userId),
          }))}
        />
      </section>
    </div>
  );
}
