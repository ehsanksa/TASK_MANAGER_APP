import { Role } from "@prisma/client";
import { requireOrgAccess } from "@/lib/session";
import { can, roleLabel, type Action } from "@/lib/permissions";
import { Check } from "lucide-react";

const ACTIONS: Action[] = ["view", "create", "edit", "assign", "share", "export", "approve", "delete", "manage"];

export default async function RolesSettingsPage({
  params,
}: {
  params: Promise<{ orgId: string }>;
}) {
  const { orgId } = await params;
  await requireOrgAccess(orgId);
  const roles = Object.values(Role);

  return (
    <div className="mx-auto max-w-5xl space-y-4 p-4 md:p-6 animate-fade-in">
      <div>
        <h1 className="text-xl font-semibold">Roles</h1>
        <p className="text-sm text-muted-foreground">
          These permissions are enforced on every create, edit, and delete. Assign a role from Members.
        </p>
      </div>
      <div className="overflow-auto rounded-lg border border-border bg-card">
        <table className="min-w-full text-sm">
          <thead className="bg-muted/40 text-left text-xs uppercase text-muted-foreground">
            <tr>
              <th className="px-3 py-2">Role</th>
              {ACTIONS.map((action) => (
                <th key={action} className="px-3 py-2 capitalize">
                  {action}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {roles.map((role) => (
              <tr key={role} className="border-t border-border">
                <td className="px-3 py-2 font-medium">{roleLabel(role)}</td>
                {ACTIONS.map((action) => (
                  <td key={action} className="px-3 py-2">
                    {can(role, action) ? <Check className="h-4 w-4 text-success" aria-label="Allowed" /> : <span className="text-muted-foreground">—</span>}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
