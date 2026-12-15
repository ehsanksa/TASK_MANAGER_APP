"use client";

import { useEffect, useState } from "react";
import { GlobalHeader } from "@/components/layout/global-header";
import { PrimaryNav } from "@/components/layout/primary-nav";
import { HierarchySidebar, type SidebarFavorite } from "@/components/layout/hierarchy-sidebar";
import { CommandPalette } from "@/components/layout/command-palette";
import { QuickCreateDialog } from "@/components/tasks/quick-create-dialog";
import type { HierarchyWorkspace } from "@/types/hierarchy";

export function AppShell({
  orgId,
  orgName,
  orgColor,
  user,
  hierarchy,
  favorites = [],
  unreadCount,
  children,
}: {
  orgId: string;
  orgName: string;
  orgColor: string;
  user: { id: string; name: string; email: string; image?: string | null; role?: string };
  hierarchy: HierarchyWorkspace[];
  favorites?: SidebarFavorite[];
  unreadCount: number;
  children: React.ReactNode;
}) {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [commandOpen, setCommandOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [mobileNav, setMobileNav] = useState(false);

  useEffect(() => {
    const openCreate = () => setCreateOpen(true);
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== "n" || event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target;
      if (target instanceof HTMLElement && target.closest("input, textarea, select, [contenteditable='true']")) return;
      event.preventDefault();
      setCreateOpen(true);
    };
    window.addEventListener("tm-open-create", openCreate);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("tm-open-create", openCreate);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  return (
    <div className="flex h-screen overflow-hidden bg-background text-foreground">
      <PrimaryNav
        orgId={orgId}
        collapsed={!sidebarOpen}
        mobileOpen={mobileNav}
        onMobileClose={() => setMobileNav(false)}
      />
      <div className="flex min-w-0 flex-1 flex-col">
        <GlobalHeader
          orgId={orgId}
          orgName={orgName}
          orgColor={orgColor}
          user={user}
          unreadCount={unreadCount}
          onToggleSidebar={() => setSidebarOpen((v) => !v)}
          onOpenCommand={() => setCommandOpen(true)}
          onQuickCreate={() => setCreateOpen(true)}
          onMobileNav={() => setMobileNav(true)}
        />
        <div className="flex min-h-0 flex-1">
          {sidebarOpen ? (
            <HierarchySidebar orgId={orgId} hierarchy={hierarchy} favorites={favorites} className="hidden md:flex" />
          ) : null}
          <main className="min-w-0 flex-1 overflow-auto">{children}</main>
        </div>
      </div>
      <CommandPalette orgId={orgId} open={commandOpen} onOpenChange={setCommandOpen} />
      <QuickCreateDialog orgId={orgId} hierarchy={hierarchy} open={createOpen} onOpenChange={setCreateOpen} />
    </div>
  );
}
