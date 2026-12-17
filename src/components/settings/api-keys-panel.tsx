"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { API_SCOPE_LABELS, API_SCOPES, type ApiScope } from "@/lib/api-scopes";

type ApiKeyRow = {
  id: string;
  name: string;
  prefix: string;
  scopes: string[];
  createdAt: string;
  lastUsedAt: string | null;
  revokedAt: string | null;
  requestsLast24h: number;
};

export function ApiKeysPanel({ orgId, initialKeys }: { orgId: string; initialKeys: ApiKeyRow[] }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [selectedScopes, setSelectedScopes] = useState<Partial<Record<ApiScope, boolean>>>({ "tasks:read": true });
  const [saving, setSaving] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const [keys, setKeys] = useState(initialKeys);

  async function onCreate(event: FormEvent) {
    event.preventDefault();
    const scopes = API_SCOPES.filter((scope) => selectedScopes[scope]);
    if (!name.trim() || !scopes.length) {
      toast.error(scopes.length ? "Name the key" : "Choose at least one scope");
      return;
    }
    setSaving(true);
    const res = await fetch(`/api/organizations/${orgId}/api-keys`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: name.trim(), scopes }),
    });
    setSaving(false);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      toast.error(data.error || "Could not create the key");
      return;
    }
    setToken(data.token);
    setKeys((current) => [{ ...data.key, requestsLast24h: data.key.requestsLast24h ?? 0 }, ...current]);
    setName("");
    router.refresh();
  }

  async function revoke(keyId: string) {
    const res = await fetch(`/api/organizations/${orgId}/api-keys/${keyId}`, { method: "DELETE" });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      toast.error(data.error || "Could not revoke the key");
      return;
    }
    setKeys((current) =>
      current.map((key) => (key.id === keyId ? { ...key, revokedAt: new Date().toISOString() } : key))
    );
    toast.success("Key revoked");
    router.refresh();
  }

  async function copyToken() {
    if (!token) return;
    await navigator.clipboard.writeText(token);
    toast.success("Key copied");
  }

  return (
    <div className="space-y-6">
      <form onSubmit={onCreate} className="space-y-4 rounded-lg border border-border bg-card p-4">
        <div className="space-y-1.5">
          <Label htmlFor="key-name">Key name</Label>
          <Input
            id="key-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Billing sync"
            maxLength={80}
          />
        </div>
        <fieldset className="space-y-2">
          <legend className="text-sm font-medium">Scopes</legend>
          {API_SCOPES.map((scope) => (
            <label key={scope} className="flex items-start gap-2 text-sm">
              <input
                type="checkbox"
                className="mt-0.5"
                checked={Boolean(selectedScopes[scope])}
                onChange={(event) =>
                  setSelectedScopes((current) => ({ ...current, [scope]: event.target.checked }))
                }
              />
              <span>
                {API_SCOPE_LABELS[scope]}
                <span className="ml-2 font-mono text-xs text-muted-foreground">{scope}</span>
              </span>
            </label>
          ))}
        </fieldset>
        <Button type="submit" disabled={saving}>
          {saving ? "Creating..." : "Create key"}
        </Button>
      </form>

      {token ? (
        <div className="space-y-2 rounded-lg border border-border bg-accent/40 p-4">
          <p className="text-sm font-medium">Copy this key now. It is stored only as a hash and will not be shown again.</p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Input readOnly value={token} aria-label="New API key" className="font-mono text-xs" />
            <Button type="button" variant="outline" onClick={copyToken}>
              Copy
            </Button>
          </div>
        </div>
      ) : null}

      <div className="overflow-auto rounded-lg border border-border bg-card">
        <table className="min-w-full text-sm">
          <thead className="bg-muted/40 text-left text-xs uppercase text-muted-foreground">
            <tr>
              <th className="px-3 py-2">Name</th>
              <th className="px-3 py-2">Prefix</th>
              <th className="px-3 py-2">Scopes</th>
              <th className="px-3 py-2">Last used</th>
              <th className="px-3 py-2">24h</th>
              <th className="px-3 py-2" />
            </tr>
          </thead>
          <tbody>
            {keys.length ? (
              keys.map((key) => (
                <tr key={key.id} className="border-t border-border">
                  <td className="px-3 py-2 font-medium">{key.name}</td>
                  <td className="px-3 py-2 font-mono text-xs">tm_{key.prefix}_…</td>
                  <td className="px-3 py-2">{key.scopes.join(", ")}</td>
                  <td className="px-3 py-2 text-muted-foreground">
                    {key.revokedAt ? "Revoked" : key.lastUsedAt ? new Date(key.lastUsedAt).toLocaleString() : "Never"}
                  </td>
                  <td className="px-3 py-2 tabular-nums text-muted-foreground">{key.requestsLast24h ?? 0}</td>
                  <td className="px-3 py-2 text-right">
                    {key.revokedAt ? null : (
                      <Button type="button" variant="outline" size="sm" onClick={() => revoke(key.id)}>
                        Revoke
                      </Button>
                    )}
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={6} className="px-3 py-6 text-muted-foreground">
                  No API keys yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
