"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { HierarchyWorkspace } from "@/types/hierarchy";

export function QuickCreateDialog({
  orgId,
  hierarchy,
  open,
  onOpenChange,
  defaultListId,
  defaultDueDate,
  afterCreate = "open",
}: {
  orgId: string;
  hierarchy: HierarchyWorkspace[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultListId?: string;
  defaultDueDate?: string;
  afterCreate?: "open" | "stay";
}) {
  const router = useRouter();
  const lists = useMemo(() => {
    const result: { id: string; label: string }[] = [];
    hierarchy.forEach((ws) => {
      ws.spaces.forEach((space) => {
        space.lists.forEach((list) => result.push({ id: list.id, label: `${ws.name} / ${space.name} / ${list.name}` }));
        space.folders.forEach((folder) => {
          folder.lists.forEach((list) =>
            result.push({ id: list.id, label: `${ws.name} / ${folder.name} / ${list.name}` })
          );
        });
      });
    });
    return result;
  }, [hierarchy]);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [listId, setListId] = useState(defaultListId ?? lists[0]?.id ?? "");
  const [priority, setPriority] = useState("NORMAL");
  const [dueDate, setDueDate] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) return;
    setDueDate(defaultDueDate ?? "");
    if (defaultListId) setListId(defaultListId);
  }, [open, defaultDueDate, defaultListId]);

  async function submit(another = false) {
    if (!title.trim() || !listId) {
      toast.error("Task name and destination are required");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orgId,
          listId,
          title: title.trim(),
          description,
          priority,
          dueDate: dueDate || null,
        }),
      });
      if (!res.ok) throw new Error("Failed");
      const task = await res.json();
      setTitle("");
      setDescription("");
      if (another) {
        toast.success("Task created. Add another name.");
        router.refresh();
      } else {
        toast.success("Task created");
        onOpenChange(false);
        if (afterCreate === "stay") {
          router.refresh();
        } else {
          router.push(`/app/${orgId}/lists/${listId}?taskId=${task.id}`);
          router.refresh();
        }
      }
    } catch {
      toast.error("Could not create task");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Create Task</DialogTitle>
          <DialogDescription>Only the task name and destination are required.</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="task-list">Destination</Label>
            <Select value={listId} onValueChange={setListId}>
              <SelectTrigger id="task-list">
                <SelectValue placeholder="Select list" />
              </SelectTrigger>
              <SelectContent>
                {lists.map((list) => (
                  <SelectItem key={list.id} value={list.id}>
                    {list.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="task-title">Task name</Label>
            <Input
              id="task-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Enter task name..."
              autoFocus
              onKeyDown={(e) => {
                if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) void submit();
              }}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="task-description">Description</Label>
            <Textarea
              id="task-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Add description or detailed requirements..."
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Priority</Label>
              <Select value={priority} onValueChange={setPriority}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="URGENT">Urgent</SelectItem>
                  <SelectItem value="HIGH">High</SelectItem>
                  <SelectItem value="NORMAL">Normal</SelectItem>
                  <SelectItem value="LOW">Low</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="task-due">Due date</Label>
              <Input id="task-due" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
            </div>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button variant="outline" onClick={() => void submit(true)} disabled={loading}>
            Create and add another
          </Button>
          <Button onClick={() => void submit(false)} disabled={loading}>
            {loading ? "Creating..." : "Create Task"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
