"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CalendarDays,
  CheckSquare,
  GanttChart,
  ClipboardList,
  FileText,
  Home,
  Inbox,
  LayoutDashboard,
  MessageSquare,
  Settings,
  Target,
  Users,
  PenTool,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { FEATURES } from "@/lib/features";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

const items = [
  { key: "home", href: "home", label: "Home", icon: Home, enabled: FEATURES.home },
  { key: "inbox", href: "inbox", label: "Inbox", icon: Inbox, enabled: FEATURES.inbox },
  { key: "myTasks", href: "my-tasks", label: "My Tasks", icon: CheckSquare, enabled: FEATURES.myTasks },
  { key: "calendar", href: "calendar", label: "Calendar", icon: CalendarDays, enabled: FEATURES.calendar },
  { key: "timeline", href: "timeline", label: "Timeline", icon: GanttChart, enabled: FEATURES.timeline },
  { key: "workspaces", href: "workspaces", label: "Workspaces", icon: ClipboardList, enabled: FEATURES.workspaces },
  { key: "dashboards", href: "dashboards", label: "Dashboards", icon: LayoutDashboard, enabled: FEATURES.dashboards },
  { key: "documents", href: "documents", label: "Documents", icon: FileText, enabled: FEATURES.documents },
  { key: "chat", href: "chat", label: "Chat", icon: MessageSquare, enabled: FEATURES.chat },
  { key: "timesheets", href: "timesheets", label: "Timesheets", icon: ClipboardList, enabled: FEATURES.timesheets },
  { key: "goals", href: "goals", label: "Goals", icon: Target, enabled: FEATURES.goals },
  { key: "whiteboards", href: "whiteboards", label: "Whiteboards", icon: PenTool, enabled: FEATURES.whiteboards },
  { key: "forms", href: "forms", label: "Forms", icon: ClipboardList, enabled: FEATURES.forms },
  { key: "teams", href: "people", label: "Teams", icon: Users, enabled: FEATURES.teams },
  { key: "settings", href: "settings/profile", label: "Settings", icon: Settings, enabled: FEATURES.settings },
] as const;

export function PrimaryNav({
  orgId,
  mobileOpen,
  onMobileClose,
}: {
  orgId: string;
  collapsed?: boolean;
  mobileOpen?: boolean;
  onMobileClose?: () => void;
}) {
  const pathname = usePathname();

  const content = (
    <nav className="flex h-full w-14 flex-col items-center gap-1 border-r border-nav/20 bg-nav py-3 text-nav-foreground">
      <Link
        href={`/app/${orgId}/home`}
        className="mb-3 flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-sm font-bold text-primary-foreground"
        onClick={onMobileClose}
      >
        TM
      </Link>
      <div className="flex flex-1 flex-col items-center gap-1 overflow-y-auto px-2">
        {items.map((item) => {
          const href = `/app/${orgId}/${item.href}`;
          const active = pathname.startsWith(href) || (item.href === "home" && pathname === `/app/${orgId}/home`);
          const Icon = item.icon;
          const button = (
            <span
              className={cn(
                "flex h-9 w-9 items-center justify-center rounded-md transition-colors",
                item.enabled
                  ? active
                    ? "bg-white/15 text-white"
                    : "text-white/70 hover:bg-white/10 hover:text-white"
                  : "cursor-not-allowed text-white/30"
              )}
            >
              <Icon className="h-4 w-4" />
            </span>
          );
          return (
            <Tooltip key={item.key}>
              <TooltipTrigger asChild>
                {item.enabled ? (
                  <Link href={href} onClick={onMobileClose}>
                    {button}
                  </Link>
                ) : (
                  <button type="button" aria-disabled>
                    {button}
                  </button>
                )}
              </TooltipTrigger>
              <TooltipContent side="right">
                {item.enabled ? item.label : `${item.label} · Coming soon`}
              </TooltipContent>
            </Tooltip>
          );
        })}
      </div>
    </nav>
  );

  return (
    <>
      <div className="hidden md:flex">{content}</div>
      {mobileOpen ? (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <button type="button" className="absolute inset-0 bg-black/40" onClick={onMobileClose} aria-label="Close navigation" />
          <div className="relative z-10 flex h-full">
            {content}
            <Button variant="ghost" size="icon" className="absolute right-[-44px] top-2 bg-card" onClick={onMobileClose}>
              <X className="h-4 w-4" />
            </Button>
          </div>
        </div>
      ) : null}
    </>
  );
}
