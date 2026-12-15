"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/utils";

type Notification = {
  id: string;
  type: string;
  title: string;
  body: string | null;
  link: string | null;
  read: boolean;
  createdAt: string;
};

const TABS = [
  { id: "all", label: "All" },
  { id: "unread", label: "Unread" },
  { id: "mentions", label: "Mentions" },
  { id: "assigned", label: "Assigned to Me" },
  { id: "comments", label: "Comments" },
  { id: "archived", label: "Archived" },
  { id: "snoozed", label: "Snoozed" },
];

export default function InboxPage() {
  const params = useParams<{ orgId: string }>();
  const orgId = params.orgId;
  const [tab, setTab] = useState("all");
  const [items, setItems] = useState<Notification[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    const res = await fetch(`/api/notifications?orgId=${orgId}&tab=${tab}`);
    if (res.ok) {
      const data = await res.json();
      setItems(data);
      setSelectedId(data[0]?.id ?? null);
    }
    setLoading(false);
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orgId, tab]);

  const selected = items.find((i) => i.id === selectedId) ?? null;

  async function mark(ids: string[], data: Record<string, unknown>) {
    const res = await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ids, ...data }),
    });
    if (!res.ok) {
      toast.error("Could not update notification");
      return;
    }
    await load();
  }

  return (
    <div className="flex h-full min-h-[70vh] flex-col md:flex-row animate-fade-in">
      <div className="w-full border-b border-border md:w-56 md:border-b-0 md:border-r">
        <div className="p-3 text-sm font-semibold">Inbox</div>
        <div className="flex gap-1 overflow-x-auto px-2 pb-2 md:flex-col md:overflow-visible">
          {TABS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`rounded-md px-3 py-2 text-left text-sm ${
                tab === item.id ? "bg-accent text-accent-foreground" : "hover:bg-muted"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div className="w-full border-b border-border md:w-96 md:border-b-0 md:border-r">
        <div className="flex items-center justify-between border-b border-border px-3 py-2">
          <span className="text-sm font-medium">{items.length} notifications</span>
          <Button
            size="sm"
            variant="ghost"
            onClick={() =>
              void fetch("/api/notifications", {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ markAllRead: true }),
              }).then(load)
            }
          >
            Mark all read
          </Button>
        </div>
        <div className="max-h-[50vh] overflow-y-auto md:max-h-none md:h-[calc(100%-41px)]">
          {loading ? (
            <div className="space-y-2 p-3">
              <div className="h-14 animate-pulse rounded bg-muted" />
              <div className="h-14 animate-pulse rounded bg-muted" />
            </div>
          ) : items.length ? (
            items.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setSelectedId(item.id);
                  if (!item.read) void mark([item.id], { read: true });
                }}
                className={`flex w-full flex-col border-b border-border px-3 py-3 text-left hover:bg-muted/40 ${
                  selectedId === item.id ? "bg-accent/40" : ""
                }`}
              >
                <div className="flex items-start gap-2">
                  {!item.read ? <span className="mt-1.5 h-2 w-2 rounded-full bg-primary" /> : <span className="w-2" />}
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium">{item.title}</div>
                    <div className="truncate text-xs text-muted-foreground">{item.body}</div>
                    <div className="mt-1 text-[11px] text-muted-foreground">{formatDate(item.createdAt)}</div>
                  </div>
                </div>
              </button>
            ))
          ) : (
            <div className="p-6 text-sm text-muted-foreground">No notifications in this tab.</div>
          )}
        </div>
      </div>

      <div className="flex-1 p-4 md:p-6">
        {selected ? (
          <div className="animate-fade-in">
            <div className="mb-1 text-xs uppercase tracking-wide text-muted-foreground">{selected.type}</div>
            <h2 className="text-xl font-semibold">{selected.title}</h2>
            <p className="mt-2 text-sm text-muted-foreground">{selected.body}</p>
            <p className="mt-2 text-xs text-muted-foreground">{formatDate(selected.createdAt)}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              {selected.link ? (
                <Button size="sm" asChild>
                  <Link href={selected.link}>Open</Link>
                </Button>
              ) : null}
              <Button size="sm" variant="outline" onClick={() => void mark([selected.id], { read: true })}>
                Mark read
              </Button>
              <Button size="sm" variant="outline" onClick={() => void mark([selected.id], { archived: true })}>
                Archive
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() =>
                  void mark([selected.id], {
                    snoozedUntil: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
                  })
                }
              >
                Snooze 1 hour
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
            Select a notification to view details
          </div>
        )}
      </div>
    </div>
  );
}
