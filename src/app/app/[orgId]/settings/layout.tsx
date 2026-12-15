import Link from "next/link";

const personalLinks = [
  { href: "profile", label: "My Profile" },
  { href: "appearance", label: "Appearance" },
  { href: "notifications", label: "Notifications" },
];

const orgLinks = [
  { href: "../organization-settings/general", label: "Organization" },
  { href: "../organization-settings/members", label: "Members" },
  { href: "../organization-settings/roles", label: "Roles" },
  { href: "settings/api", label: "API" },
  { href: "settings/audit", label: "Audit log" },
];

export default async function SettingsLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ orgId: string }>;
}) {
  const { orgId } = await params;
  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-6 p-4 md:flex-row md:p-6">
      <aside className="w-full shrink-0 md:w-52">
        <h1 className="mb-3 text-lg font-semibold">Settings</h1>
        <div className="mb-4">
          <div className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Personal</div>
          <nav className="space-y-1">
            {personalLinks.map((link) => (
              <Link
                key={link.href}
                href={`/app/${orgId}/settings/${link.href}`}
                className="block rounded-md px-2 py-1.5 text-sm hover:bg-muted"
              >
                {link.label}
              </Link>
            ))}
          </nav>
        </div>
        <div>
          <div className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Organization</div>
          <nav className="space-y-1">
            {orgLinks.map((link) => (
              <Link
                key={link.href}
                href={`/app/${orgId}/${link.href.replace("../", "")}`}
                className="block rounded-md px-2 py-1.5 text-sm hover:bg-muted"
              >
                {link.label}
              </Link>
            ))}
          </nav>
        </div>
      </aside>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
