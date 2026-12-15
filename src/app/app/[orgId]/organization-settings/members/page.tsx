import { Role } from "@prisma/client";
import { requireOrgAccess } from "@/lib/session";
import { publicUserSelect } from "@/lib/hierarchy";
import { prisma } from "@/lib/prisma";
import { can, hasRoleAtLeast, roleLabel } from "@/lib/permissions";
import { MembersManager } from "@/components/settings/members-manager";

export default async function OrgMembersSettingsPage({
  params,
}: {
  params: Promise<{ orgId: string }>;
}) {
  const { orgId } = await params;
  const { role } = await requireOrgAccess(orgId);
  const [members, invitations] = await Promise.all([
    prisma.membership.findMany({
      where: { organizationId: orgId },
      include: { user: { select: publicUserSelect } },
      orderBy: { createdAt: "asc" },
    }),
    prisma.invitation.findMany({
      where: { organizationId: orgId },
      orderBy: { createdAt: "asc" },
    }),
  ]);

  const roles = Object.values(Role)
    .filter((value) => value !== Role.SUPER_ADMIN && hasRoleAtLeast(role, value))
    .map((value) => ({ value, label: roleLabel(value) }));

  return (
    <div className="mx-auto max-w-4xl space-y-4 p-4 md:p-6 animate-fade-in">
      <div>
        <h1 className="text-xl font-semibold">Members</h1>
        <p className="text-sm text-muted-foreground">Invite people and assign the roles enforced across the app.</p>
      </div>
      <MembersManager
        orgId={orgId}
        canManage={can(role, "manage")}
        roles={roles}
        members={members.map((member) => ({
          membershipId: member.id,
          name: member.user.name,
          email: member.user.email,
          role: member.role,
        }))}
        invitations={invitations.map((invite) => ({
          id: invite.id,
          email: invite.email,
          role: invite.role,
        }))}
      />
    </div>
  );
}
