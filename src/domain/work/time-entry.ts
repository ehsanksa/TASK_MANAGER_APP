import { parseCalendarDate } from "@/domain/shared/calendar-date";
import { fail, ok, type Result } from "@/domain/shared/result";

export const TIME_ENTRY_MINUTES_MAX = 1440;
export const TIME_ENTRY_NOTE_MAX = 500;

export function planTimeEntry(input: { workDate: string; minutes: number; note?: string }): Result<{
  workDate: Date;
  minutes: number;
  note: string;
}> {
  const workDate = parseCalendarDate(input.workDate);
  if (!workDate) return fail("invalid_date", "Invalid date");
  if (!Number.isInteger(input.minutes) || input.minutes < 1 || input.minutes > TIME_ENTRY_MINUTES_MAX) {
    return fail("invalid_minutes", "Minutes must be a whole number from 1 to 1440");
  }
  const note = (input.note ?? "").trim();
  if (note.length > TIME_ENTRY_NOTE_MAX) {
    return fail("invalid_note", "Note must be 500 characters or fewer");
  }
  return ok({ workDate, minutes: input.minutes, note });
}
