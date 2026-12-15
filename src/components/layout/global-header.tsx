"use client";

import Link from "next/link";
import { signOut } from "next-auth/react";
import { useState } from "react";
import { useTheme } from "next-themes";
import {
  Archive,
  Bell,
  HelpCircle,
  LogOut,
  Menu,
  Moon,
  PanelLeft,
  Plus,
  Search,
  Settings,
  Sun,
} from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { initials } from "@/lib/utils";
import { ShortcutsDialog } from "@/components/layout/shortcuts-dialog";
import { TimeTracker } from "@/components/layout/time-tracker";

export function GlobalHeader({
  orgId,
  orgName,
  orgColor,
  user,
  unreadCount,
  onToggleSidebar,
  onOpenCommand,
  onQuickCreate,
  onMobileNav,
}: {
  orgId: string;
  orgName: string;
  orgColor: string;
  user: { id: string; name: string; email: string; image?: string | null; role?: string };
  unreadCount: number;
  onToggleSidebar: () => void;
  onOpenCommand: () => void;
  onQuickCreate: () => void;
  onMobileNav: () => void;
}) {
  const { theme, setTheme } = useTheme();
  const [helpOpen, setHelpOpen] = useState(false);

  return (
    <header className="flex h-12 items-center gap-2 border-b border-border bg-card px-3">
      <Button variant="ghost" size="icon" className="md:hidden" onClick={onMobileNav} aria-label="Open navigation">
        <Menu className="h-4 w-4" />
      </Button>
      <Button variant="ghost" size="icon" className="hidden md:inline-flex" onClick={onToggleSidebar} aria-label="Toggle sidebar">
        <PanelLeft className="h-4 w-4" />
      </Button>

      <Link href={`/app/${orgId}/home`} className="hidden items-center gap-2 sm:flex">
        <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: orgColor }} />
        <span className="max-w-[180px] truncate text-sm font-semibold">{orgName}</span>
      </Link>

      <button
        type="button"
        onClick={onOpenCommand}
        className="ml-2 flex h-8 min-w-0 flex-1 items-center gap-2 rounded-md border border-border bg-background px-3 text-left text-sm text-muted-foreground transition-colors hover:bg-muted sm:max-w-md"
      >
        <Search className="h-4 w-4 shrink-0" />
        <span className="truncate">Search tasks, people, documents...</span>
        <kbd className="ml-auto hidden rounded border border-border bg-card px-1.5 py-0.5 text-[10px] text-muted-foreground sm:inline">
          ⌘K
        </kbd>
      </button>

      <div className="ml-auto flex items-center gap-1">
        <Button size="sm" onClick={onQuickCreate}>
          <Plus className="h-4 w-4" />
          <span className="hidden sm:inline">Create</span>
        </Button>

        <TimeTracker orgId={orgId} />

        <Button variant="ghost" size="icon" asChild>
          <Link href={`/app/${orgId}/inbox`} aria-label="Notifications" className="relative">
            <Bell className="h-4 w-4" />
            {unreadCount > 0 ? (
              <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] text-destructive-foreground">
                {unreadCount > 9 ? "9+" : unreadCount}
              </span>
            ) : null}
          </Link>
        </Button>

        <Tooltip>
          <TooltipTrigger asChild>
            <Button variant="ghost" size="icon" aria-label="Help and shortcuts" onClick={() => setHelpOpen(true)}>
              <HelpCircle className="h-4 w-4" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Help and shortcuts</TooltipContent>
        </Tooltip>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" className="relative h-9 w-9 rounded-full p-0">
              <Avatar className="h-8 w-8">
                <AvatarImage src={user.image ?? undefined} alt={user.name} />
                <AvatarFallback>{initials(user.name)}</AvatarFallback>
              </Avatar>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuLabel>
              <div className="flex flex-col">
                <span>{user.name}</span>
                <span className="text-xs font-normal text-muted-foreground">{user.email}</span>
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <Link href={`/app/${orgId}/settings/profile`}>
                <Settings className="h-4 w-4" /> Profile settings
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link href={`/app/${orgId}/archive`}>
                <Archive className="h-4 w-4" /> Archive
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link href={`/app/${orgId}/settings/appearance`}>
                {theme === "dark" ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />} Appearance
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
            >
              {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              Toggle theme
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={() => signOut({ callbackUrl: "/auth/login" })}
              className="text-destructive focus:text-destructive"
            >
              <LogOut className="h-4 w-4" /> Sign out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <ShortcutsDialog open={helpOpen} onOpenChange={setHelpOpen} />
    </header>
  );
}
