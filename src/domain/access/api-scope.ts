export const API_SCOPES = [
  "structure:read",
  "members:read",
  "tasks:read",
  "tasks:write",
  "comments:read",
  "comments:write",
  "time:read",
  "time:write",
] as const;

export type ApiScope = (typeof API_SCOPES)[number];

export const API_SCOPE_LABELS: Record<ApiScope, string> = {
  "structure:read": "Read workspaces, spaces, folders, and lists",
  "members:read": "Read members",
  "tasks:read": "Read tasks",
  "tasks:write": "Create, update, and delete tasks",
  "comments:read": "Read comments",
  "comments:write": "Create comments",
  "time:read": "Read time entries",
  "time:write": "Create and delete time entries",
};

/** Requests allowed per key inside each rolling window. */
export const API_RATE_LIMIT = 120;
export const API_RATE_WINDOW_MS = 60_000;

export function isApiScope(value: string): value is ApiScope {
  return (API_SCOPES as readonly string[]).includes(value);
}

export function parseScopes(value: string): ApiScope[] {
  try {
    const parsed = JSON.parse(value) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((scope): scope is ApiScope => typeof scope === "string" && isApiScope(scope));
  } catch {
    return [];
  }
}
