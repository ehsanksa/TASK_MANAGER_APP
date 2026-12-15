import { requireOrgAccess } from "@/lib/session";
import { can } from "@/lib/permissions";
import { OrgGeneralForm } from "@/components/settings/org-general-form";

export default async function OrgGeneralSettingsPage({
  params,
}: {
  params: Promise<{ orgId: string }>;
}) {
  const { orgId } = await params;
  const { org, role } = await requireOrgAccess(orgId);

  return (
    <div className="mx-auto max-w-3xl space-y-4 p-4 md:p-6 animate-fade-in">
      <div>
        <h1 className="text-xl font-semibold">Organization settings</h1>
        <p className="text-sm text-muted-foreground">Company-wide identity and defaults.</p>
      </div>
      <OrgGeneralForm
        orgId={orgId}
        canManage={can(role, "manage")}
        org={{
          name: org.name,
          slug: org.slug,
          description: org.description,
          size: org.size,
          brandColor: org.brandColor,
        }}
      />
    </div>
  );
}
