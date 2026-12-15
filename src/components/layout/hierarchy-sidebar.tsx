"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ChevronDown,
  ChevronRight,
  Folder,
  List as ListIcon,
  MoreHorizontal,
  Plus,
  Search,
  Star,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { HierarchyWorkspace } from "@/types/hierarchy";
import { toast } from "sonner";

export type SidebarFavorite = {
  targetType: string;
  targetId: string;
  name: string;
  href: string;
};

export function HierarchySidebar({
  orgId,
  hierarchy,
  favorites = [],
  className,
}: {
  orgId: string;
  hierarchy: HierarchyWorkspace[];
  favorites?: SidebarFavorite[];
  className?: string;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [expanded, setExpanded] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    hierarchy.forEach((ws) => {
      initial[ws.id] = true;
      ws.spaces.forEach((space) => {
        initial[space.id] = true;
      });
    });
    return initial;
  });

  const filtered = useMemo(() => {
    if (!query.trim()) return hierarchy;
    const q = query.toLowerCase();
    return hierarchy
      .map((ws) => ({
        ...ws,
        spaces: ws.spaces
          .map((space) => ({
            ...space,
            folders: space.folders
              .map((folder) => ({
                ...folder,
                lists: folder.lists.filter((list) => list.name.toLowerCase().includes(q)),
                children: folder.children?.filter(
                  (child) =>
                    child.name.toLowerCase().includes(q) ||
                    child.lists.some((list) => list.name.toLowerCase().includes(q))
                ),
              }))
              .filter(
                (folder) =>
                  folder.name.toLowerCase().includes(q) ||
                  folder.lists.length > 0 ||
                  (folder.children?.length ?? 0) > 0
              ),
            lists: space.lists.filter((list) => list.name.toLowerCase().includes(q)),
          }))
          .filter(
            (space) =>
              space.name.toLowerCase().includes(q) ||
              space.folders.length > 0 ||
              space.lists.length > 0
          ),
      }))
      .filter((ws) => ws.name.toLowerCase().includes(q) || ws.spaces.length > 0);
  }, [hierarchy, query]);

  function toggle(id: string) {
    setExpanded((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  const favoriteKeys = new Set(favorites.map((item) => `${item.targetType}:${item.targetId}`));

  async function mutate(url: string, method: string, body: Record<string, unknown>, success: string) {
    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      toast.error(data.error || "Could not update");
      return;
    }
    toast.success(success);
    router.refresh();
  }

  function renameNode(kind: string, id: string, current: string) {
    const name = window.prompt("Name", current);
    if (!name?.trim() || name.trim() === current) return;
    void mutate(`/api/${kind}/${id}`, "PATCH", { name: name.trim() }, "Renamed");
  }

  function archiveNode(kind: string, id: string, current: string) {
    if (!window.confirm(`Archive "${current}"?`)) return;
    void mutate(`/api/${kind}/${id}`, "PATCH", { archived: true }, "Archived");
  }

  function toggleFavorite(targetType: string, targetId: string) {
    const active = favoriteKeys.has(`${targetType}:${targetId}`);
    void mutate(
      "/api/favorites",
      active ? "DELETE" : "POST",
      { orgId, targetType, targetId },
      active ? "Removed from favorites" : "Added to favorites"
    );
  }

  async function createList(folderId: string) {
    const name = window.prompt("List name");
    if (!name?.trim()) return;
    const res = await fetch("/api/lists", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ folderId, name: name.trim(), orgId }),
    });
    if (!res.ok) {
      toast.error("Could not create list");
      return;
    }
    const list = await res.json();
    toast.success("List created");
    router.push(`/app/${orgId}/lists/${list.id}`);
    router.refresh();
  }

  async function createSpace(workspaceId: string) {
    const name = window.prompt("Space name");
    if (!name?.trim()) return;
    const res = await fetch("/api/spaces", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ workspaceId, name: name.trim(), orgId }),
    });
    if (!res.ok) {
      toast.error("Could not create space");
      return;
    }
    toast.success("Space created");
    router.refresh();
  }

  return (
    <aside className={cn("w-64 shrink-0 flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground", className)}>
      <div className="border-b border-sidebar-border p-3">
        <div className="relative">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search hierarchy"
            className="h-9 pl-8"
          />
        </div>
      </div>
      <div className="flex-1 overflow-y-auto p-2">
        <div className="mb-3 px-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
          Favorites
        </div>
        <Link
          href={`/app/${orgId}/my-tasks`}
          className={cn(
            "mb-1 flex items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-muted",
            pathname.includes("/my-tasks") && "bg-accent text-accent-foreground"
          )}
        >
          <Star className="h-3.5 w-3.5 text-warning" />
          My Tasks
        </Link>
        {favorites.map((favorite) => (
          <Link
            key={`${favorite.targetType}:${favorite.targetId}`}
            href={favorite.href}
            className={cn(
              "mb-1 flex items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-muted",
              pathname.startsWith(favorite.href) && "bg-accent text-accent-foreground"
            )}
          >
            <Star className="h-3.5 w-3.5 text-warning" />
            <span className="truncate">{favorite.name}</span>
          </Link>
        ))}

        <div className="mb-2 mt-4 px-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
          Workspaces
        </div>

        {filtered.map((workspace) => (
          <div key={workspace.id} className="mb-1">
            <div className="group flex items-center gap-1 rounded-md px-1 py-1 hover:bg-muted/70">
              <button type="button" className="rounded p-0.5 hover:bg-muted" onClick={() => toggle(workspace.id)}>
                {expanded[workspace.id] ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
              </button>
              <Link href={`/app/${orgId}/workspaces/${workspace.id}`} className="flex min-w-0 flex-1 items-center gap-2 text-sm font-medium">
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: workspace.color }} />
                <span className="truncate">{workspace.name}</span>
              </Link>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon" className="h-6 w-6 opacity-0 group-hover:opacity-100">
                    <MoreHorizontal className="h-3.5 w-3.5" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onClick={() => createSpace(workspace.id)}>
                    <Plus className="h-4 w-4" /> Add space
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => renameNode("workspaces", workspace.id, workspace.name)}>
                    Rename
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => toggleFavorite("workspace", workspace.id)}>
                    {favoriteKeys.has(`workspace:${workspace.id}`) ? "Unfavorite" : "Favorite"}
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => archiveNode("workspaces", workspace.id, workspace.name)}>
                    Archive
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>

            {expanded[workspace.id]
              ? workspace.spaces.map((space) => (
                  <div key={space.id} className="ml-3">
                    <div className="group flex items-center gap-1 rounded-md px-1 py-1 hover:bg-muted/70">
                      <button type="button" className="rounded p-0.5 hover:bg-muted" onClick={() => toggle(space.id)}>
                        {expanded[space.id] ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
                      </button>
                      <Link href={`/app/${orgId}/spaces/${space.id}`} className="flex min-w-0 flex-1 items-center gap-2 text-sm">
                        <span className="h-2 w-2 rounded-sm" style={{ backgroundColor: space.color }} />
                        <span className="truncate">{space.name}</span>
                      </Link>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" className="h-6 w-6 opacity-0 group-hover:opacity-100">
                            <MoreHorizontal className="h-3.5 w-3.5" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem
                            onClick={() => {
                              const name = window.prompt("Folder name");
                              if (!name?.trim()) return;
                              void mutate("/api/folders", "POST", { spaceId: space.id, name: name.trim() }, "Folder created");
                            }}
                          >
                            Add folder
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={() => {
                              const name = window.prompt("List name");
                              if (!name?.trim()) return;
                              void mutate("/api/lists", "POST", { spaceId: space.id, name: name.trim() }, "List created");
                            }}
                          >
                            Add list
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => renameNode("spaces", space.id, space.name)}>Rename</DropdownMenuItem>
                          <DropdownMenuItem onClick={() => toggleFavorite("space", space.id)}>
                            {favoriteKeys.has(`space:${space.id}`) ? "Unfavorite" : "Favorite"}
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => archiveNode("spaces", space.id, space.name)}>Archive</DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                    {expanded[space.id] ? (
                      <div className="ml-4">
                        {space.folders.map((folder) => (
                          <div key={folder.id}>
                            <div className="group flex items-center gap-1 rounded-md px-1 py-1 hover:bg-muted/70">
                              <button type="button" className="rounded p-0.5 hover:bg-muted" onClick={() => toggle(folder.id)}>
                                {expanded[folder.id] ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
                              </button>
                              <Link href={`/app/${orgId}/folders/${folder.id}`} className="flex min-w-0 flex-1 items-center gap-2 text-sm">
                                <Folder className="h-3.5 w-3.5 text-muted-foreground" />
                                <span className="truncate">{folder.name}</span>
                              </Link>
                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <Button variant="ghost" size="icon" className="h-6 w-6 opacity-0 group-hover:opacity-100">
                                    <MoreHorizontal className="h-3.5 w-3.5" />
                                  </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end">
                                  <DropdownMenuItem onClick={() => createList(folder.id)}>Add list</DropdownMenuItem>
                                  <DropdownMenuItem
                                    onClick={() => {
                                      const name = window.prompt("Subfolder name");
                                      if (!name?.trim()) return;
                                      void mutate(
                                        "/api/folders",
                                        "POST",
                                        { spaceId: space.id, parentId: folder.id, name: name.trim() },
                                        "Subfolder created"
                                      );
                                    }}
                                  >
                                    Add subfolder
                                  </DropdownMenuItem>
                                  <DropdownMenuItem onClick={() => renameNode("folders", folder.id, folder.name)}>
                                    Rename
                                  </DropdownMenuItem>
                                  <DropdownMenuItem onClick={() => toggleFavorite("folder", folder.id)}>
                                    {favoriteKeys.has(`folder:${folder.id}`) ? "Unfavorite" : "Favorite"}
                                  </DropdownMenuItem>
                                  <DropdownMenuItem onClick={() => archiveNode("folders", folder.id, folder.name)}>
                                    Archive
                                  </DropdownMenuItem>
                                </DropdownMenuContent>
                              </DropdownMenu>
                            </div>
                            {expanded[folder.id]
                              ? (
                                <>
                                  {folder.children?.map((child) => (
                                    <div key={child.id} className="ml-4">
                                      <Link
                                        href={`/app/${orgId}/folders/${child.id}`}
                                        className="flex items-center gap-2 rounded-md px-2 py-1 text-sm hover:bg-muted"
                                      >
                                        <Folder className="h-3.5 w-3.5 text-muted-foreground" />
                                        <span className="truncate">{child.name}</span>
                                      </Link>
                                      {child.lists.map((list) => {
                                        const href = `/app/${orgId}/lists/${list.id}`;
                                        return (
                                          <Link
                                            key={list.id}
                                            href={href}
                                            className={cn(
                                              "ml-6 flex items-center gap-2 rounded-md px-2 py-1 text-sm hover:bg-muted",
                                              pathname.startsWith(href) && "bg-accent text-accent-foreground"
                                            )}
                                          >
                                            <ListIcon className="h-3.5 w-3.5" />
                                            <span className="truncate">{list.name}</span>
                                          </Link>
                                        );
                                      })}
                                    </div>
                                  ))}
                                  {folder.lists.map((list) => {
                                  const href = `/app/${orgId}/lists/${list.id}`;
                                  const active = pathname.startsWith(href);
                                  return (
                                    <Link
                                      key={list.id}
                                      href={href}
                                      className={cn(
                                        "group ml-6 flex items-center gap-2 rounded-md px-2 py-1 text-sm hover:bg-muted",
                                        active && "bg-accent text-accent-foreground"
                                      )}
                                    >
                                      <ListIcon className="h-3.5 w-3.5" style={{ color: list.color ?? undefined }} />
                                      <span className="flex-1 truncate">{list.name}</span>
                                      <button
                                        type="button"
                                        className="rounded p-0.5 opacity-0 hover:bg-muted group-hover:opacity-100"
                                        aria-label={favoriteKeys.has(`list:${list.id}`) ? "Unfavorite list" : "Favorite list"}
                                        onClick={(event) => {
                                          event.preventDefault();
                                          event.stopPropagation();
                                          toggleFavorite("list", list.id);
                                        }}
                                      >
                                        <Star className={cn("h-3 w-3", favoriteKeys.has(`list:${list.id}`) ? "text-warning" : "text-muted-foreground")} />
                                      </button>
                                    </Link>
                                  );
                                })}
                                </>
                              ) : null}
                          </div>
                        ))}
                        {space.lists.map((list) => {
                          const href = `/app/${orgId}/lists/${list.id}`;
                          const active = pathname.startsWith(href);
                          return (
                            <Link
                              key={list.id}
                              href={href}
                              className={cn(
                                "ml-2 flex items-center gap-2 rounded-md px-2 py-1 text-sm hover:bg-muted",
                                active && "bg-accent text-accent-foreground"
                              )}
                            >
                              <ListIcon className="h-3.5 w-3.5" style={{ color: list.color ?? undefined }} />
                              <span className="truncate">{list.name}</span>
                            </Link>
                          );
                        })}
                      </div>
                    ) : null}
                  </div>
                ))
              : null}
          </div>
        ))}
      </div>
      <div className="border-t border-sidebar-border p-2">
        <Button
          variant="outline"
          className="w-full justify-start"
          onClick={async () => {
            const name = window.prompt("Workspace name");
            if (!name?.trim()) return;
            const res = await fetch("/api/workspaces", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ orgId, name: name.trim() }),
            });
            if (!res.ok) {
              toast.error("Could not create workspace");
              return;
            }
            const ws = await res.json();
            toast.success("Workspace created");
            router.push(`/app/${orgId}/workspaces/${ws.id}`);
            router.refresh();
          }}
        >
          <Plus className="h-4 w-4" /> Create Workspace
        </Button>
      </div>
    </aside>
  );
}
