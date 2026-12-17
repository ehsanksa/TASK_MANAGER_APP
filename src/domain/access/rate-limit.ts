import { API_RATE_LIMIT, API_RATE_WINDOW_MS } from "@/domain/access/api-scope";

export type RateLimitDecision = {
  allowed: boolean;
  limit: number;
  remaining: number;
  reset: number;
  retryAfterSeconds?: number;
};

export function evaluateRateLimit(input: {
  recent: number;
  now: Date;
  limit?: number;
  windowMs?: number;
}): RateLimitDecision {
  const limit = input.limit ?? API_RATE_LIMIT;
  const windowMs = input.windowMs ?? API_RATE_WINDOW_MS;
  const reset = Math.ceil((input.now.getTime() + windowMs) / 1000);
  if (input.recent >= limit) {
    return {
      allowed: false,
      limit,
      remaining: 0,
      reset,
      retryAfterSeconds: Math.ceil(windowMs / 1000),
    };
  }
  return {
    allowed: true,
    limit,
    remaining: limit - input.recent,
    reset,
  };
}
