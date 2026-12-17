const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function parseEmailList(value: unknown): string[] {
  const raw = Array.isArray(value) ? value.join("\n") : String(value ?? "");
  const emails = raw
    .split(/[\s,;]+/)
    .map((part) => part.trim().toLowerCase())
    .filter((email) => EMAIL.test(email));
  return [...new Set(emails)];
}
