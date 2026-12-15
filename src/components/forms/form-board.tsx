"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type Field = { id: string; label: string; required: boolean };
type Submission = { id: string; answers: Record<string, string>; submitter: string; createdAt: string };

export function FormBoard({
  orgId,
  formId,
  title,
  fields,
  submissions,
  canEdit,
  canSubmit,
  canArchive,
}: {
  orgId: string;
  formId: string;
  title: string;
  fields: Field[];
  submissions: Submission[];
  canEdit: boolean;
  canSubmit: boolean;
  canArchive: boolean;
}) {
  const router = useRouter();
  const [label, setLabel] = useState("");
  const [required, setRequired] = useState(false);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);

  async function addField() {
    const next = label.trim();
    if (!next) {
      toast.error("A question needs a label");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`/api/forms/${formId}/fields`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orgId, label: next, required }),
      });
      if (!res.ok) throw new Error("Failed");
      setLabel("");
      setRequired(false);
      router.refresh();
    } catch {
      toast.error("Could not add the question");
    } finally {
      setLoading(false);
    }
  }

  async function submit() {
    setLoading(true);
    try {
      const res = await fetch(`/api/forms/${formId}/submissions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orgId, answers }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as { error?: string } | null;
        throw new Error(data?.error || "Failed");
      }
      setAnswers({});
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not submit the form");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6 p-4 md:p-6">
      <div className="flex items-center justify-between gap-3">
        <div>
          <Link href={`/app/${orgId}/forms`} className="text-sm text-muted-foreground hover:underline">
            All forms
          </Link>
          <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        </div>
        {canArchive ? (
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              void (async () => {
                const res = await fetch(`/api/forms/${formId}`, {
                  method: "PATCH",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ orgId, archived: true }),
                });
                if (!res.ok) {
                  toast.error("Could not archive the form");
                  return;
                }
                router.push(`/app/${orgId}/forms`);
                router.refresh();
              })();
            }}
          >
            Archive
          </Button>
        ) : null}
      </div>
      {canEdit ? (
        <form
          className="flex flex-wrap items-center gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            void addField();
          }}
        >
          <Input value={label} onChange={(event) => setLabel(event.target.value)} placeholder="New question" aria-label="New question" className="max-w-sm" />
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={required} onChange={(event) => setRequired(event.target.checked)} />
            Required
          </label>
          <Button type="submit" disabled={loading}>
            Add question
          </Button>
        </form>
      ) : null}
      {fields.length ? (
        <form
          className="space-y-3"
          onSubmit={(event) => {
            event.preventDefault();
            void submit();
          }}
        >
          {fields.map((field) => (
            <label key={field.id} className="block space-y-1 text-sm">
              <span className="font-medium">
                {field.label}
                {field.required ? " *" : ""}
              </span>
              <Input
                value={answers[field.id] ?? ""}
                onChange={(event) => setAnswers((current) => ({ ...current, [field.id]: event.target.value }))}
                required={field.required}
                disabled={!canSubmit}
                aria-label={field.label}
              />
            </label>
          ))}
          {canSubmit ? (
            <Button type="submit" disabled={loading}>
              Submit
            </Button>
          ) : null}
        </form>
      ) : (
        <p className="text-sm text-muted-foreground">No questions yet.</p>
      )}
      <div className="space-y-2">
        <h2 className="text-sm font-semibold">Submissions</h2>
        {submissions.length ? (
          submissions.map((submission) => (
            <article key={submission.id} className="rounded-lg border border-border bg-card px-4 py-3 text-sm">
              <div className="mb-1 text-xs text-muted-foreground">
                {submission.submitter} · {submission.createdAt}
              </div>
              {fields.map((field) => (
                <p key={field.id}>
                  <span className="font-medium">{field.label}: </span>
                  {submission.answers[field.id] || "—"}
                </p>
              ))}
            </article>
          ))
        ) : (
          <p className="text-sm text-muted-foreground">No submissions yet.</p>
        )}
      </div>
    </div>
  );
}
