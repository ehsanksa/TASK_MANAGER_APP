/** Drop stamps outside the window, then allow the attempt only when the bucket still has room. */
export function recordAttempt(previous: number[], now: number, limit: number, windowMs: number) {
  const stamps = previous.filter((stamp) => now - stamp < windowMs);
  if (stamps.length >= limit) return { allowed: false, stamps };
  return { allowed: true, stamps: [...stamps, now] };
}
