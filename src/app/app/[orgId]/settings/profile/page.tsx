import { requireOrgAccess } from "@/lib/session";
import { ProfileForm } from "@/components/settings/profile-form";

export default async function ProfileSettingsPage({
  params,
}: {
  params: Promise<{ orgId: string }>;
}) {
  const { orgId } = await params;
  const { membership } = await requireOrgAccess(orgId);

  return (
    <div className="animate-fade-in space-y-4">
      <div>
        <h2 className="text-xl font-semibold">My Profile</h2>
        <p className="text-sm text-muted-foreground">Update how you appear across Task Manager.</p>
      </div>
      <ProfileForm
        user={{
          id: membership.user.id,
          name: membership.user.name,
          email: membership.user.email,
          jobTitle: membership.user.jobTitle,
          bio: membership.user.bio,
        }}
      />
    </div>
  );
}
