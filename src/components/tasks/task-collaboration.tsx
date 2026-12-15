"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { formatDate, initials, parseTags } from "@/lib/utils";
import type { TaskRecord } from "@/components/tasks/task-types";

export function TaskCollaboration({
  orgId,
  task,
  onTask,
}: {
  orgId: string;
  task: TaskRecord;
  onTask: (task: TaskRecord) => void;
}) {
  const router = useRouter();
  const [subtaskTitle, setSubtaskTitle] = useState("");
  const [itemText, setItemText] = useState<Record<string, string>>({});
  const [comment, setComment] = useState("");
  const [tags, setTags] = useState(parseTags(task.tags).join(", "));

  async function reload() {
    const refreshed = await fetch(`/api/tasks/${task.id}`);
    if (!refreshed.ok) {
      toast.error("Could not refresh task");
      return;
    }
    onTask(await refreshed.json());
    router.refresh();
  }

  async function addSubtask() {
    if (!subtaskTitle.trim()) return;
    const res = await fetch("/api/tasks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        orgId,
        listId: task.listId,
        parentId: task.id,
        title: subtaskTitle.trim(),
      }),
    });
    if (!res.ok) {
      toast.error("Could not add subtask");
      return;
    }
    setSubtaskTitle("");
    await reload();
  }

  async function toggleSubtask(sub: TaskRecord) {
    const statuses = task.list?.statuses ?? [];
    const done = statuses.find((status) => status.category === "DONE");
    const todo = statuses.find((status) => status.category === "NOT_STARTED");
    const statusId = sub.completedAt ? todo?.id : done?.id;
    if (!statusId) {
      toast.error("This list has no status to complete the subtask");
      return;
    }
    const res = await fetch(`/api/tasks/${sub.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ statusId }),
    });
    if (!res.ok) {
      toast.error("Could not update subtask");
      return;
    }
    await reload();
  }

  async function addChecklist() {
    const name = window.prompt("Checklist name", "Checklist");
    if (!name?.trim()) return;
    const res = await fetch(`/api/tasks/${task.id}/checklists`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: name.trim() }),
    });
    if (!res.ok) {
      toast.error("Could not add checklist");
      return;
    }
    await reload();
  }

  async function addItem(checklistId: string) {
    const text = itemText[checklistId]?.trim();
    if (!text) return;
    const res = await fetch(`/api/tasks/${task.id}/checklist-items`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ checklistId, text }),
    });
    if (!res.ok) {
      toast.error("Could not add item");
      return;
    }
    setItemText((prev) => ({ ...prev, [checklistId]: "" }));
    await reload();
  }

  async function toggleItem(itemId: string, completed: boolean) {
    const res = await fetch(`/api/tasks/${task.id}/checklist-items`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ itemId, completed }),
    });
    if (!res.ok) {
      toast.error("Could not update item");
      return;
    }
    await reload();
  }

  async function saveTags() {
    const next = tags
      .split(",")
      .map((tag) => tag.trim())
      .filter(Boolean);
    const res = await fetch(`/api/tasks/${task.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tags: next }),
    });
    if (!res.ok) {
      toast.error("Could not save tags");
      return;
    }
    onTask(await res.json());
  }

  async function addComment() {
    if (!comment.trim()) return;
    const res = await fetch(`/api/tasks/${task.id}/comments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ body: comment.trim() }),
    });
    if (!res.ok) {
      toast.error("Could not add comment");
      return;
    }
    setComment("");
    await reload();
    toast.success("Comment added");
  }

  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <div className="text-sm font-medium">Tags</div>
        <Input
          value={tags}
          onChange={(e) => setTags(e.target.value)}
          onBlur={() => void saveTags()}
          placeholder="design, urgent"
        />
        <p className="text-xs text-muted-foreground">Separate tags with commas. Saved on blur.</p>
      </div>

      <div>
        <h3 className="mb-2 text-sm font-semibold">Subtasks</h3>
        <div className="space-y-1">
          {task.subtasks?.map((sub) => (
            <div key={sub.id} className="flex items-center gap-2 rounded-md border border-border px-2 py-1.5 text-sm">
              <Checkbox
                checked={!!sub.completedAt}
                onCheckedChange={() => void toggleSubtask(sub)}
                aria-label={`Complete ${sub.title}`}
              />
              <span className={sub.completedAt ? "flex-1 text-muted-foreground line-through" : "flex-1"}>
                {sub.title}
              </span>
            </div>
          ))}
        </div>
        <div className="mt-2 flex gap-2">
          <Input
            value={subtaskTitle}
            onChange={(e) => setSubtaskTitle(e.target.value)}
            placeholder="Add subtask"
            onKeyDown={(e) => {
              if (e.key === "Enter") void addSubtask();
            }}
          />
          <Button variant="outline" size="icon" onClick={() => void addSubtask()} aria-label="Add subtask">
            <Plus className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <div>
        <div className="mb-2 flex items-center justify-between">
          <h3 className="text-sm font-semibold">Checklists</h3>
          <Button variant="outline" size="sm" onClick={() => void addChecklist()}>
            <Plus className="h-3.5 w-3.5" /> Checklist
          </Button>
        </div>
        {task.checklists?.map((list) => (
          <div key={list.id} className="mb-3 rounded-md border border-border p-3">
            <div className="mb-2 text-sm font-medium">{list.name}</div>
            <div className="space-y-1">
              {list.items.map((item) => (
                <label key={item.id} className="flex items-center gap-2 text-sm">
                  <Checkbox
                    checked={item.completed}
                    onCheckedChange={(checked) => void toggleItem(item.id, !!checked)}
                  />
                  <span className={item.completed ? "text-muted-foreground line-through" : ""}>{item.text}</span>
                </label>
              ))}
            </div>
            <div className="mt-2 flex gap-2">
              <Input
                value={itemText[list.id] ?? ""}
                onChange={(e) => setItemText((prev) => ({ ...prev, [list.id]: e.target.value }))}
                placeholder="Add item"
                onKeyDown={(e) => {
                  if (e.key === "Enter") void addItem(list.id);
                }}
              />
              <Button variant="outline" size="sm" onClick={() => void addItem(list.id)}>
                Add
              </Button>
            </div>
          </div>
        ))}
        {!task.checklists?.length ? (
          <p className="text-sm text-muted-foreground">No checklists yet.</p>
        ) : null}
      </div>

      <Tabs defaultValue="comments">
        <TabsList>
          <TabsTrigger value="comments">Comments</TabsTrigger>
          <TabsTrigger value="activity">Activity</TabsTrigger>
        </TabsList>
        <TabsContent value="comments" className="space-y-3">
          <div className="space-y-3">
            {task.comments?.map((entry) => (
              <div key={entry.id} className="flex gap-2">
                <Avatar className="h-7 w-7">
                  <AvatarFallback className="text-[10px]">{initials(entry.author.name)}</AvatarFallback>
                </Avatar>
                <div className="flex-1 rounded-md border border-border bg-muted/30 p-2">
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold">{entry.author.name}</span>
                    <span className="text-[11px] text-muted-foreground">{formatDate(entry.createdAt)}</span>
                  </div>
                  <p className="text-sm">{entry.body}</p>
                </div>
              </div>
            ))}
          </div>
          <Textarea
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="Write a comment... Mention someone with @email"
            className="min-h-[70px]"
          />
          <Button onClick={() => void addComment()} disabled={!comment.trim()}>
            Comment
          </Button>
        </TabsContent>
        <TabsContent value="activity" className="space-y-2">
          {task.activities?.length ? (
            task.activities.map((activity) => (
              <div key={activity.id} className="rounded-md border border-border px-3 py-2 text-sm">
                <span className="font-medium">{activity.actor.name}</span>{" "}
                <span className="text-muted-foreground">{activity.action}</span>
                <div className="text-xs text-muted-foreground">{formatDate(activity.createdAt)}</div>
              </div>
            ))
          ) : (
            <p className="text-sm text-muted-foreground">No activity yet.</p>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
