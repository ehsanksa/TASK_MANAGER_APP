export const STATUS_CATEGORIES = ["NOT_STARTED", "ACTIVE", "DONE", "CLOSED"] as const;

export type StatusCategory = (typeof STATUS_CATEGORIES)[number];

export function statusCompletesWork(category: string | null | undefined) {
  return category === "DONE" || category === "CLOSED";
}

/** Done and closed work records a completion instant. Every other category clears it. */
export function completionTimestamp(category: string | null | undefined, now: Date): Date | null {
  return statusCompletesWork(category) ? now : null;
}
