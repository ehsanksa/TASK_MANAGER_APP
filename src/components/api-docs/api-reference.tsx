"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { ApiOperation, HttpMethod, OpenApiDocument } from "@/lib/openapi";

const METHODS: HttpMethod[] = ["get", "post", "patch", "delete"];

const methodClass: Record<HttpMethod, string> = {
  get: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  post: "bg-sky-500/15 text-sky-700 dark:text-sky-300",
  patch: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
  delete: "bg-red-500/15 text-red-700 dark:text-red-300",
};

type OperationView = { method: HttpMethod; path: string; operation: ApiOperation };

type CallResult = {
  status: number;
  statusText: string;
  body: string;
  rateLimit: string | null;
};

const KEY_STORAGE = "task-manager-api-key";

function exampleBody(operation: ApiOperation) {
  const example = operation.requestBody?.content["application/json"].example;
  return example === undefined ? "" : JSON.stringify(example, null, 2);
}

export function ApiReference({ spec }: { spec: OpenApiDocument }) {
  const operations = useMemo<OperationView[]>(() => {
    const list: OperationView[] = [];
    for (const [path, methods] of Object.entries(spec.paths)) {
      for (const method of METHODS) {
        const operation = methods[method];
        if (operation) list.push({ method, path, operation });
      }
    }
    return list;
  }, [spec]);

  const [selectedId, setSelectedId] = useState(operations[0]?.operation.operationId ?? "");
  const selected = operations.find((item) => item.operation.operationId === selectedId) ?? operations[0];
  const [apiKey, setApiKey] = useState("");
  const [params, setParams] = useState<Record<string, string>>({});
  const [body, setBody] = useState("");
  const [sending, setSending] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [result, setResult] = useState<CallResult | null>(null);

  useEffect(() => {
    setApiKey(window.sessionStorage.getItem(KEY_STORAGE) ?? "");
  }, []);

  useEffect(() => {
    if (!selected) return;
    const next: Record<string, string> = {};
    for (const parameter of selected.operation.parameters ?? []) {
      next[parameter.name] = parameter.example === undefined ? "" : String(parameter.example);
    }
    setParams(next);
    setBody(exampleBody(selected.operation));
    setResult(null);
    setFormError(null);
  }, [selected]);

  function rememberKey(value: string) {
    setApiKey(value);
    if (value) window.sessionStorage.setItem(KEY_STORAGE, value);
    else window.sessionStorage.removeItem(KEY_STORAGE);
  }

  async function onSend(event: FormEvent) {
    event.preventDefault();
    if (!selected) return;
    setFormError(null);

    let path = `${spec.servers[0]?.url ?? "/api/v1"}${selected.path}`;
    for (const parameter of selected.operation.parameters ?? []) {
      if (parameter.in !== "path") continue;
      const value = params[parameter.name]?.trim() ?? "";
      if (!value) {
        setFormError(`${parameter.name} is required`);
        return;
      }
      path = path.replace(`{${parameter.name}}`, encodeURIComponent(value));
    }

    const url = new URL(path, window.location.origin);
    for (const parameter of selected.operation.parameters ?? []) {
      if (parameter.in !== "query") continue;
      const value = params[parameter.name]?.trim() ?? "";
      if (value) url.searchParams.set(parameter.name, value);
    }

    const headers = new Headers();
    if (apiKey.trim()) headers.set("Authorization", `Bearer ${apiKey.trim()}`);
    let payload: string | undefined;
    if (selected.operation.requestBody) {
      try {
        payload = JSON.stringify(JSON.parse(body || "{}"));
      } catch {
        setFormError("Request body must be JSON");
        return;
      }
      headers.set("Content-Type", "application/json");
    }

    setSending(true);
    try {
      const response = await fetch(url, { method: selected.method.toUpperCase(), headers, body: payload });
      const text = await response.text();
      let pretty = text;
      try {
        pretty = JSON.stringify(JSON.parse(text), null, 2);
      } catch {
        pretty = text;
      }
      const limit = response.headers.get("X-RateLimit-Limit");
      const remaining = response.headers.get("X-RateLimit-Remaining");
      setResult({
        status: response.status,
        statusText: response.statusText,
        body: pretty,
        rateLimit: limit ? `${remaining ?? "?"} of ${limit} requests remaining this minute` : null,
      });
    } catch {
      setFormError("The request could not be sent");
    } finally {
      setSending(false);
    }
  }

  const serverUrl = spec.servers[0]?.url ?? "/api/v1";

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Developer reference</p>
            <h1 className="text-xl font-semibold">{spec.info.title}</h1>
          </div>
          <div className="flex items-center gap-3 text-sm">
            <a className="text-primary hover:underline" href="/api/v1/openapi.json">
              OpenAPI JSON
            </a>
            <Link className="text-primary hover:underline" href="/auth/login">
              Sign in
            </Link>
          </div>
        </div>
      </header>

      <div className="mx-auto grid max-w-6xl gap-6 px-4 py-6 md:grid-cols-[16rem_minmax(0,1fr)]">
        <nav className="space-y-4 md:sticky md:top-4 md:max-h-[calc(100vh-2rem)] md:overflow-auto">
          {spec.tags.map((tag) => {
            const tagged = operations.filter((item) => item.operation.tags.includes(tag.name));
            if (!tagged.length) return null;
            return (
              <div key={tag.name}>
                <div className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{tag.name}</div>
                <div className="space-y-1">
                  {tagged.map((item) => {
                    const active = item.operation.operationId === selected?.operation.operationId;
                    return (
                      <button
                        key={item.operation.operationId}
                        type="button"
                        onClick={() => setSelectedId(item.operation.operationId)}
                        className={`flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm ${
                          active ? "bg-accent text-accent-foreground" : "hover:bg-muted"
                        }`}
                      >
                        <span className={`w-14 shrink-0 rounded px-1 py-0.5 text-center font-mono text-[10px] font-semibold uppercase ${methodClass[item.method]}`}>
                          {item.method}
                        </span>
                        <span className="truncate font-mono text-xs">{item.path}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </nav>

        <div className="min-w-0 space-y-6">
          <section className="space-y-3 rounded-lg border border-border bg-card p-4">
            <p className="whitespace-pre-wrap text-sm leading-6 text-muted-foreground">{spec.info.description}</p>
            <p className="text-sm">
              Base URL <span className="font-mono">{serverUrl}</span>. Keys are created in the signed-in app at Settings → API.
            </p>
          </section>

          {selected ? (
            <section className="space-y-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`rounded px-2 py-0.5 font-mono text-xs font-semibold uppercase ${methodClass[selected.method]}`}>
                    {selected.method}
                  </span>
                  <code className="text-sm">{serverUrl}{selected.path}</code>
                </div>
                <h2 className="mt-2 text-lg font-semibold">{selected.operation.summary}</h2>
                {selected.operation.description ? (
                  <p className="mt-1 text-sm text-muted-foreground">{selected.operation.description}</p>
                ) : null}
              </div>

              <form onSubmit={onSend} className="space-y-4 rounded-lg border border-border bg-card p-4">
                <div className="space-y-1.5">
                  <Label htmlFor="api-key">API key</Label>
                  <Input
                    id="api-key"
                    type="password"
                    autoComplete="off"
                    value={apiKey}
                    onChange={(event) => rememberKey(event.target.value)}
                    placeholder="tm_..."
                    className="font-mono text-xs"
                  />
                  <p className="text-xs text-muted-foreground">Kept in this browser tab only. Leave it blank for the public service check.</p>
                </div>

                {(selected.operation.parameters ?? []).map((parameter) => (
                  <div key={`${parameter.in}-${parameter.name}`} className="space-y-1.5">
                    <Label htmlFor={`param-${parameter.name}`}>
                      {parameter.name}
                      <span className="ml-2 font-normal text-muted-foreground">{parameter.in}{parameter.required ? " · required" : ""}</span>
                    </Label>
                    <Input
                      id={`param-${parameter.name}`}
                      value={params[parameter.name] ?? ""}
                      onChange={(event) => setParams((current) => ({ ...current, [parameter.name]: event.target.value }))}
                      className="font-mono text-xs"
                    />
                    {parameter.description ? <p className="text-xs text-muted-foreground">{parameter.description}</p> : null}
                  </div>
                ))}

                {selected.operation.requestBody ? (
                  <div className="space-y-1.5">
                    <Label htmlFor="request-body">JSON body</Label>
                    <textarea
                      id="request-body"
                      value={body}
                      onChange={(event) => setBody(event.target.value)}
                      rows={8}
                      spellCheck={false}
                      className="w-full rounded-md border border-input bg-background px-3 py-2 font-mono text-xs"
                    />
                  </div>
                ) : null}

                {formError ? <p className="text-sm text-destructive">{formError}</p> : null}
                <Button type="submit" disabled={sending}>
                  {sending ? "Sending..." : "Send request"}
                </Button>
              </form>

              {result ? (
                <div className="space-y-2 rounded-lg border border-border bg-card p-4">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h3 className="text-sm font-semibold">
                      {result.status} {result.statusText}
                    </h3>
                    {result.rateLimit ? <p className="text-xs text-muted-foreground">{result.rateLimit}</p> : null}
                  </div>
                  <pre className="overflow-auto rounded-md bg-muted p-3 font-mono text-xs">{result.body}</pre>
                </div>
              ) : null}

              <div className="space-y-2">
                <h3 className="text-sm font-semibold">Responses</h3>
                {Object.entries(selected.operation.responses).map(([status, response]) => {
                  const example = response.content?.["application/json"]?.example;
                  return (
                    <details key={status} className="rounded-lg border border-border bg-card px-3 py-2">
                      <summary className="cursor-pointer text-sm">
                        <span className="font-mono">{status}</span>
                        <span className="ml-2 text-muted-foreground">{response.description}</span>
                      </summary>
                      {example !== undefined ? (
                        <pre className="mt-2 overflow-auto rounded-md bg-muted p-3 font-mono text-xs">
                          {JSON.stringify(example, null, 2)}
                        </pre>
                      ) : null}
                    </details>
                  );
                })}
              </div>
            </section>
          ) : null}
        </div>
      </div>
    </div>
  );
}
