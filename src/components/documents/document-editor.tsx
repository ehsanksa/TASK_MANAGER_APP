"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

export function DocumentEditor({
  orgId,
  documentId,
  initialTitle,
  initialBody,
  canEdit,
  canArchive,
}: {
  orgId: string;
  documentId: string;
  initialTitle: string;
  initialBody: string;
  canEdit: boolean;
  canArchive: boolean;
}) {
  const router = useRouter();
  const [title, setTitle] = useState(initialTitle);
  const [body, setBody] = useState(initialBody);
  const [status, setStatus] = useState<"idle" | "saving" | "saved">("idle");
  const titleRef = useRef(initialTitle);
  const bodyRef = useRef(initialBody);
  const savedTitleRef = useRef(initialTitle);
  const savedBodyRef = useRef(initialBody);
  const leavingRef = useRef(false);

  function pendingPatch() {
    if (!canEdit) return null;
    const patch: { title?: string; body?: string } = {};
    const nextTitle = titleRef.current.trim();
    if (!nextTitle) {
      titleRef.current = savedTitleRef.current;
      setTitle(savedTitleRef.current);
      toast.error("A document needs a title");
    } else if (nextTitle !== savedTitleRef.current) {
      patch.title = nextTitle;
      titleRef.current = nextTitle;
      setTitle(nextTitle);
    }
    if (bodyRef.current !== savedBodyRef.current) patch.body = bodyRef.current;
    if (patch.title === undefined && patch.body === undefined) return null;
    return patch;
  }

  async function save(patch: { title?: string; body?: string }) {
    setStatus("saving");
    const res = await fetch(`/api/documents/${documentId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orgId, ...patch }),
    });
    if (!res.ok) {
      if (!leavingRef.current) {
        setStatus("idle");
        toast.error("Could not save the document");
      }
      return false;
    }
    if (patch.title !== undefined) savedTitleRef.current = patch.title;
    if (patch.body !== undefined) savedBodyRef.current = patch.body;
    if (!leavingRef.current) setStatus("saved");
    router.refresh();
    return true;
  }

  async function savePending() {
    const patch = pendingPatch();
    if (!patch) return true;
    return save(patch);
  }

  async function archive() {
    leavingRef.current = true;
    const patch = pendingPatch();
    const res = await fetch(`/api/documents/${documentId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orgId, ...patch, archived: true }),
    });
    if (!res.ok) {
      leavingRef.current = false;
      toast.error("Could not archive the document");
      return;
    }
    router.push(`/app/${orgId}/documents`);
    router.refresh();
  }

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-4 p-4 md:p-6">
      <div className="flex items-center justify-between gap-3">
        <Link href={`/app/${orgId}/documents`} className="text-sm text-muted-foreground hover:underline">
          All documents
        </Link>
        <div className="flex items-center gap-2">
          <span className="text-xs text-muted-foreground">
            {status === "saving" ? "Saving…" : status === "saved" ? "Saved" : canEdit ? "Edits save when you leave a field" : "View only"}
          </span>
          {canArchive ? (
            <Button size="sm" variant="outline" onClick={() => void archive()}>
              Archive
            </Button>
          ) : null}
        </div>
      </div>
      <Input
        value={title}
        onChange={(event) => {
          titleRef.current = event.target.value;
          setTitle(event.target.value);
        }}
        onBlur={() => {
          void savePending();
        }}
        readOnly={!canEdit}
        aria-label="Document title"
        className="h-12 border-none px-0 text-2xl font-semibold shadow-none focus-visible:ring-0"
      />
      <Textarea
        value={body}
        onChange={(event) => {
          bodyRef.current = event.target.value;
          setBody(event.target.value);
        }}
        onBlur={() => {
          void savePending();
        }}
        readOnly={!canEdit}
        aria-label="Document body"
        placeholder="Write the document…"
        className="min-h-[420px] resize-y text-base leading-relaxed"
      />
    </div>
  );
}
