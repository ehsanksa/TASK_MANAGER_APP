import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function initials(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export function parseTags(tags: string | null | undefined): string[] {
  if (!tags) return [];
  try {
    const parsed = JSON.parse(tags);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

/** Date-only values are stored as UTC midnight. Treat those as that calendar day so UTC+ offsets do not shift them. */
export function calendarDate(value: Date | string | null | undefined): Date | null {
  if (!value) return null;
  const parsed = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(parsed.getTime())) return null;
  const dateOnly =
    typeof value === "string"
      ? /T00:00:00(?:\.000)?Z$/.test(value)
      : parsed.getUTCHours() === 0 &&
        parsed.getUTCMinutes() === 0 &&
        parsed.getUTCSeconds() === 0 &&
        parsed.getUTCMilliseconds() === 0;
  if (dateOnly) {
    return new Date(parsed.getUTCFullYear(), parsed.getUTCMonth(), parsed.getUTCDate());
  }
  const local = new Date(parsed);
  local.setHours(0, 0, 0, 0);
  return local;
}

export function dateInputValue(value: Date | string | null | undefined) {
  const day = calendarDate(value);
  if (!day) return "";
  const month = String(day.getMonth() + 1).padStart(2, "0");
  const date = String(day.getDate()).padStart(2, "0");
  return `${day.getFullYear()}-${month}-${date}`;
}

export function formatEstimate(minutes: number | null | undefined) {
  if (!minutes) return null;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours && rest) return `${hours}h ${rest}m`;
  if (hours) return `${hours}h`;
  return `${rest}m`;
}

export function formatDate(date: Date | string | null | undefined) {
  const day = calendarDate(date);
  if (!day) return null;
  return day.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: day.getFullYear() !== new Date().getFullYear() ? "numeric" : undefined,
  });
}

export function isOverdue(date: Date | string | null | undefined, completed?: boolean) {
  const day = calendarDate(date);
  if (!day || completed) return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return day.getTime() < today.getTime();
}

export function isDueToday(date: Date | string | null | undefined) {
  const day = calendarDate(date);
  if (!day) return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return day.getTime() === today.getTime();
}

export function greetingForNow(date = new Date()) {
  const hour = date.getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}
