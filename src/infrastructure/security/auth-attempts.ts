import { recordAttempt } from "@/domain/access/attempt-limit";

type Buckets = Map<string, number[]>;

const globalForAttempts = globalThis as unknown as { authAttempts?: Buckets };

const buckets: Buckets = globalForAttempts.authAttempts ?? new Map();
globalForAttempts.authAttempts = buckets;

export function takeAuthAttempt(key: string, limit: number, windowMs: number, now = Date.now()) {
  const result = recordAttempt(buckets.get(key) ?? [], now, limit, windowMs);
  buckets.set(key, result.stamps);
  return result.allowed;
}

export function clientAddress(request: Request) {
  const forwarded = request.headers.get("x-forwarded-for");
  const first = forwarded?.split(",")[0]?.trim();
  return first || request.headers.get("x-real-ip") || "unknown";
}

export const AUTH_LIMITS = {
  login: { limit: 8, windowMs: 15 * 60 * 1000 },
  register: { limit: 5, windowMs: 60 * 60 * 1000 },
  forgot: { limit: 5, windowMs: 60 * 60 * 1000 },
  reset: { limit: 8, windowMs: 60 * 60 * 1000 },
} as const;
