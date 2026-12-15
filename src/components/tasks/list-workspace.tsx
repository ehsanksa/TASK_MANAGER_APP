"use client";

import { useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { Filter, LayoutGrid, List as ListIcon, Plus, Table2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { EmptyState } from "@/components/ui/empty-state";
import { ListView } from "@/components/tasks/list-view";
import { BoardView } from "@/components/tasks/board-view";
import { TableView } from "@/components/tasks/table-view";
import { TaskDrawer } from "@/components/tasks/task-drawer";
import { QuickCreateDialog } from "@/components/tasks/quick-create-dialog";
import type { TaskRecord, TaskStatus, TaskUser } from "@/components/tasks/task-types";
import type { HierarchyWorkspace } from "@/types/hierarchy";

function groupTasks(tasks: TaskRecord[], groupBy: string) {
  const roots = tasks.filter((task) => !task.parentId);
  if (groupBy === "status") {
    const groups: { key: string; label: string; items: TaskRecord[] }[] = [];
    const index = new Map<string, number>();
    for (const task of roots) {
      const label = task.status?.name ?? "No status";
      if (!index.has(label)) {
        index.set(label, groups.length);
        groups.push({ key: label, label, items: [] });
      }
      groups[index.get(label)!].items.push(task);
    }
    return groups;
  }
  if (groupBy === "priority") {
    const labels: Record<string, string> = {
      URGENT: "Urgent",
      HIGH: "High",
      NORMAL: "Normal",
      LOW: "Low",
    };
    return ["URGENT", "HIGH", "NORMAL", "LOW"]
      .map((key) => ({
        key,
        label: labels[key],
        items: roots.filter((task) => task.priority === key),
      }))
      .filter((group) => group.items.length);
  }
  return [{ key: "all", label: "", items: roots }];
}

type ViewType = "list" | "board" | "table";

export function ListWorkspace({
  orgId,
  listId,
  listName,
  breadcrumb,
  tasks: initialTasks,
  statuses,
  members,
  hierarchy,
}: {
  orgId: string;
  listId: string;
  listName: string;
  breadcrumb: string;
  tasks: TaskRecord[];
  statuses: TaskStatus[];
  members: TaskUser[];
  hierarchy: HierarchyWorkspace[];
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const view = (searchParams.get("view") as ViewType) || "list";
  const taskId = searchParams.get("taskId");
  const [tasks, setTasks] = useState(initialTasks);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [query, setQuery] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("all");
  const [groupBy, setGroupBy] = useState("none");
  const [createOpen, setCreateOpen] = useState(false);

  const filtered = useMemo(() => {
    return tasks.filter((task) => {
      if (query && !task.title.toLowerCase().includes(query.toLowerCase())) return false;
      if (priorityFilter !== "all" && task.priority !== priorityFilter) return false;
      return true;
    });
  }, [tasks, query, priorityFilter]);

  const groups = useMemo(() => groupTasks(filtered, groupBy), [filtered, groupBy]);

  function setView(next: ViewType) {
    const params = new URLSearchParams(searchParams.toString());
    params.set("view", next);
    router.replace(`?${params.toString()}`);
  }

  function openTask(id: string) {
    const params = new URLSearchParams(searchParams.toString());
    params.set("taskId", id);
    router.replace(`?${params.toString()}`);
  }

  function closeTask() {
    const params = new URLSearchParams(searchParams.toString());
    params.delete("taskId");
    router.replace(`?${params.toString()}`);
    router.refresh();
  }

  async function patchTask(id: string, data: Record<string, unknown>) {
    const res = await fetch(`/api/tasks/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    if (!res.ok) {
      toast.error("Update failed");
      return;
    }
    const updated = await res.json();
    setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, ...updated } : t)));
    router.refresh();
  }

  async function bulkUpdate(data: Record<string, unknown>) {
    if (!selectedIds.length) return;
    const res = await fetch("/api/tasks/bulk", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orgId, ids: selectedIds, ...data }),
    });
    if (!res.ok) {
      toast.error("Bulk update failed");
      return;
    }
    toast.success(`Updated ${selectedIds.length} tasks`);
    setSelectedIds([]);
    router.refresh();
    const refreshed = await fetch(`/api/tasks?listId=${listId}`);
    if (refreshed.ok) setTasks(await refreshed.json());
  }

  function toggleSelect(id: string) {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  return (
    <div className="flex h-full flex-col animate-fade-in">
      <div className="border-b border-border bg-card px-4 py-3">
        <div className="mb-1 text-xs text-muted-foreground">{breadcrumb}</div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-xl font-semibold tracking-tight">{listName}</h1>
          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" /> New Task
          </Button>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <div className="flex rounded-md border border-border p-0.5">
            {(
              [
                ["list", ListIcon, "List"],
                ["board", LayoutGrid, "Board"],
                ["table", Table2, "Table"],
              ] as const
            ).map(([key, Icon, label]) => (
              <Button
                key={key}
                size="sm"
                variant={view === key ? "secondary" : "ghost"}
                onClick={() => setView(key)}
              >
                <Icon className="h-4 w-4" /> {label}
              </Button>
            ))}
          </div>
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search tasks"
            className="h-8 w-48"
          />
          <Select value={priorityFilter} onValueChange={setPriorityFilter}>
            <SelectTrigger className="h-8 w-36">
              <Filter className="h-3.5 w-3.5" />
              <SelectValue placeholder="Priority" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All priorities</SelectItem>
              <SelectItem value="URGENT">Urgent</SelectItem>
              <SelectItem value="HIGH">High</SelectItem>
              <SelectItem value="NORMAL">Normal</SelectItem>
              <SelectItem value="LOW">Low</SelectItem>
            </SelectContent>
          </Select>
          <Select value={groupBy} onValueChange={setGroupBy}>
            <SelectTrigger className="h-8 w-36">
              <SelectValue placeholder="Group by" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">No grouping</SelectItem>
              <SelectItem value="status">Status</SelectItem>
              <SelectItem value="priority">Priority</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {selectedIds.length ? (
        <div className="flex items-center gap-2 border-b border-border bg-accent/40 px-4 py-2 text-sm">
          <span className="font-medium">{selectedIds.length} selected</span>
          <Select onValueChange={(statusId) => void bulkUpdate({ statusId })}>
            <SelectTrigger className="h-8 w-40">
              <SelectValue placeholder="Set status" />
            </SelectTrigger>
            <SelectContent>
              {statuses.map((s) => (
                <SelectItem key={s.id} value={s.id}>
                  {s.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select onValueChange={(priority) => void bulkUpdate({ priority })}>
            <SelectTrigger className="h-8 w-36">
              <SelectValue placeholder="Set priority" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="URGENT">Urgent</SelectItem>
              <SelectItem value="HIGH">High</SelectItem>
              <SelectItem value="NORMAL">Normal</SelectItem>
              <SelectItem value="LOW">Low</SelectItem>
            </SelectContent>
          </Select>
          <Button variant="ghost" size="sm" onClick={() => setSelectedIds([])}>
            Clear
          </Button>
        </div>
      ) : null}

      <div className="flex-1 overflow-auto p-4">
        {!filtered.some((task) => !task.parentId) ? (
          <EmptyState
            icon={ListIcon}
            title="No tasks yet"
            description="Create your first task to begin managing work in this list."
            actionLabel="Create Task"
            onAction={() => setCreateOpen(true)}
          />
        ) : view === "board" ? (
          <BoardView
            tasks={filtered}
            statuses={statuses}
            onOpenTask={openTask}
            onStatusChange={(id, statusId) => void patchTask(id, { statusId })}
          />
        ) : (
          <div className="space-y-4">
            {groups.map((group) => (
              <section key={group.key}>
                {group.label ? (
                  <h2 className="mb-2 text-sm font-semibold">
                    {group.label}{" "}
                    <span className="text-xs font-normal text-muted-foreground">{group.items.length}</span>
                  </h2>
                ) : null}
                {view === "table" ? (
                  <TableView
                    tasks={group.items}
                    selectedIds={selectedIds}
                    onToggleSelect={toggleSelect}
                    onOpenTask={openTask}
                  />
                ) : (
                  <ListView
                    tasks={group.items}
                    selectedIds={selectedIds}
                    onToggleSelect={toggleSelect}
                    onOpenTask={openTask}
                    onToggleComplete={(task) => {
                      const done = statuses.find((s) => s.category === "DONE");
                      const todo = statuses.find((s) => s.category === "NOT_STARTED");
                      void patchTask(task.id, {
                        statusId: task.completedAt ? todo?.id : done?.id,
                        progress: task.completedAt ? 0 : 100,
                      });
                    }}
                  />
                )}
              </section>
            ))}
          </div>
        )}
      </div>

      <TaskDrawer
        orgId={orgId}
        taskId={taskId}
        members={members}
        open={!!taskId}
        onOpenChange={(open) => {
          if (!open) closeTask();
        }}
      />
      <QuickCreateDialog
        orgId={orgId}
        hierarchy={hierarchy}
        open={createOpen}
        onOpenChange={setCreateOpen}
        defaultListId={listId}
      />
    </div>
  );
}
