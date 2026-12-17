import { describe, expect, test } from "vitest";
import { formatApiKey, isBearerApiKey } from "@/domain/access/api-key-token";
import { parseScopes } from "@/domain/access/api-scope";
import { evaluateRateLimit } from "@/domain/access/rate-limit";
import { allowsInApp, parseNotificationPrefs } from "@/domain/collaboration/notification-preference";
import { recordAttempt } from "@/domain/access/attempt-limit";
import { can, hasRoleAtLeast } from "@/domain/identity/permission";
import { passwordIssue } from "@/domain/identity/password";
import { placeList } from "@/domain/organization/list-placement";
import { parseCalendarDate } from "@/domain/shared/calendar-date";
import { parseEmailList } from "@/domain/shared/email-list";
import { slugify } from "@/domain/shared/slug";
import { goalProgressPercent, planGoalChange } from "@/domain/work/goal";
import { completionTimestamp } from "@/domain/work/status";
import { assertSchedule, isDueWithinHours, nextSortOrder, normalizeTitle } from "@/domain/work/task";
import { planTaskDependency } from "@/domain/work/task-dependency";
import { planTaskUpdate } from "@/domain/work/task-update";
import { planTimeEntry } from "@/domain/work/time-entry";

const now = new Date("2026-06-01T12:00:00.000Z");

describe("identity", () => {
  test("ranks roles and gates actions", () => {
    expect(hasRoleAtLeast("ORG_OWNER", "MEMBER")).toBe(true);
    expect(hasRoleAtLeast("EXTERNAL_GUEST", "MEMBER")).toBe(false);
    expect(can("MEMBER", "edit")).toBe(true);
    expect(can("MEMBER", "delete")).toBe(false);
    expect(can("EXTERNAL_GUEST", "view")).toBe(true);
    expect(can("EXTERNAL_GUEST", "create")).toBe(false);
    expect(can("WORKSPACE_ADMIN", "manage")).toBe(true);
  });

  test("requires a mixed password and stops after the window is full", () => {
    expect(passwordIssue("short")).toMatch(/8 characters/);
    expect(passwordIssue("alllowercase1")).toMatch(/uppercase/);
    expect(passwordIssue("GoodPass1")).toBeNull();
    const first = recordAttempt([], 1_000, 2, 60_000);
    const second = recordAttempt(first.stamps, 2_000, 2, 60_000);
    const third = recordAttempt(second.stamps, 3_000, 2, 60_000);
    expect(first.allowed).toBe(true);
    expect(second.allowed).toBe(true);
    expect(third.allowed).toBe(false);
    expect(third.stamps).toHaveLength(2);
  });
});

describe("shared values", () => {
  test("parses a real calendar day and rejects impossible ones", () => {
    expect(parseCalendarDate("2026-02-28")?.toISOString()).toBe("2026-02-28T00:00:00.000Z");
    expect(parseCalendarDate("2026-02-31")).toBeNull();
    expect(parseCalendarDate("02-28-2026")).toBeNull();
  });

  test("collects unique emails from mixed input", () => {
    expect(parseEmailList("Ada@Example.com, ada@example.com\nBob@example.com; nope")).toEqual([
      "ada@example.com",
      "bob@example.com",
    ]);
  });

  test("slugifies names", () => {
    expect(slugify("  North Wind! ")).toBe("north-wind");
    expect(slugify("!!!")).toBe("organization");
  });

  test("places a list on exactly one parent", () => {
    expect(placeList("space", null)).toEqual({ ok: true, value: { spaceId: "space", folderId: null } });
    expect(placeList("space", "folder").ok).toBe(false);
    expect(placeList(null, null).ok).toBe(false);
  });
});

describe("work rules", () => {
  test("completes work only for done and closed statuses", () => {
    expect(completionTimestamp("DONE", now)?.toISOString()).toBe(now.toISOString());
    expect(completionTimestamp("CLOSED", now)).toEqual(now);
    expect(completionTimestamp("ACTIVE", now)).toBeNull();
    expect(completionTimestamp(null, now)).toBeNull();
  });

  test("plans a status change and newly added assignees", () => {
    const planned = planTaskUpdate({
      existing: {
        title: "Ship",
        priority: "NORMAL",
        statusId: "todo",
        estimateMin: null,
        assigneeIds: ["ada"],
      },
      patch: { statusId: "done", assigneeIds: ["ada", "ada", "ben"] },
      statusCategory: "DONE",
      now,
    });
    expect(planned.ok).toBe(true);
    if (!planned.ok) return;
    expect(planned.value.data.completedAt).toEqual(now);
    expect(planned.value.data.statusId).toBe("done");
    expect(planned.value.assigneeIds).toEqual(["ada", "ben"]);
    expect(planned.value.addedAssigneeIds).toEqual(["ben"]);
    expect(planned.value.changes).toEqual(["status", "assignees"]);
  });

  test("clears completion when a task leaves done", () => {
    const planned = planTaskUpdate({
      existing: {
        title: "Ship",
        priority: "NORMAL",
        statusId: "done",
        estimateMin: 30,
        assigneeIds: [],
      },
      patch: { statusId: null, estimateMin: 30 },
      statusCategory: null,
      now,
    });
    expect(planned.ok).toBe(true);
    if (!planned.ok) return;
    expect(planned.value.data.completedAt).toBeNull();
    expect(planned.value.data.estimateMin).toBeUndefined();
    expect(planned.value.changes).toEqual(["status"]);
  });

  test("rejects an illegal progress value and a blank title", () => {
    expect(planTaskUpdate({
      existing: { title: "Ship", priority: "NORMAL", statusId: null, estimateMin: null, assigneeIds: [] },
      patch: { progress: 120 },
      statusCategory: null,
      now,
    }).ok).toBe(false);
    expect(normalizeTitle("   ").ok).toBe(false);
    expect(nextSortOrder(null)).toBe(0);
    expect(nextSortOrder(4)).toBe(5);
  });

  test("keeps the start date on or before the due date", () => {
    const start = new Date("2026-06-02T00:00:00.000Z");
    const due = new Date("2026-06-01T00:00:00.000Z");
    expect(assertSchedule(start, due).ok).toBe(false);
    expect(assertSchedule(due, start).ok).toBe(true);
    expect(assertSchedule(due, due).ok).toBe(true);
    expect(assertSchedule(null, due).ok).toBe(true);
  });

  test("notices a due date inside the next day and ignores the past", () => {
    expect(isDueWithinHours(new Date("2026-06-02T10:00:00.000Z"), now)).toBe(true);
    expect(isDueWithinHours(new Date("2026-05-01T10:00:00.000Z"), now)).toBe(false);
  });

  test("rejects a dependency cycle and a self link", () => {
    const edges = [
      { blockerId: "a", blockedId: "b" },
      { blockerId: "b", blockedId: "c" },
    ];
    expect(planTaskDependency(edges, "c", "a").ok).toBe(false);
    expect(planTaskDependency(edges, "a", "a").ok).toBe(false);
    expect(planTaskDependency(edges, "a", "c").ok).toBe(true);
  });

  test("plans a time entry and a goal change", () => {
    const entry = planTimeEntry({ workDate: "2026-06-01", minutes: 90, note: "  review  " });
    expect(entry.ok).toBe(true);
    if (entry.ok) expect(entry.value.note).toBe("review");
    expect(planTimeEntry({ workDate: "2026-02-31", minutes: 30 }).ok).toBe(false);
    expect(planTimeEntry({ workDate: "2026-06-01", minutes: 0 }).ok).toBe(false);

    expect(goalProgressPercent(1, 4)).toBe(25);
    expect(goalProgressPercent(8, 4)).toBe(100);
    expect(goalProgressPercent(1, 0)).toBe(0);
    const goal = planGoalChange({ current: 2, dueDate: "2026-12-01" });
    expect(goal.ok).toBe(true);
    if (goal.ok) expect(goal.value.dueDate?.toISOString()).toBe("2026-12-01T00:00:00.000Z");
    expect(planGoalChange({ dueDate: "2026-02-31" }).ok).toBe(false);
  });
});

describe("access and notifications", () => {
  test("parses scopes and formats a key", () => {
    expect(parseScopes('["tasks:read","nope",1]')).toEqual(["tasks:read"]);
    expect(parseScopes("not-json")).toEqual([]);
    expect(formatApiKey("abcd", "secret")).toBe("tm_abcd_secret");
    expect(isBearerApiKey("tm_abcd_secret")).toBe(true);
    expect(isBearerApiKey("sk_live")).toBe(false);
  });

  test("allows the last request in a window and blocks the next", () => {
    expect(evaluateRateLimit({ recent: 119, now, limit: 120, windowMs: 60_000 })).toMatchObject({
      allowed: true,
      remaining: 1,
    });
    const blocked = evaluateRateLimit({ recent: 120, now, limit: 120, windowMs: 60_000 });
    expect(blocked.allowed).toBe(false);
    expect(blocked.remaining).toBe(0);
    expect(blocked.retryAfterSeconds).toBe(60);
  });

  test("keeps in-app delivery off when the preference says so", () => {
    const raw = JSON.stringify({ assigned: { inApp: false, email: true } });
    expect(parseNotificationPrefs(raw).assigned).toEqual({ inApp: false, email: true });
    expect(allowsInApp(raw, "ASSIGNED")).toBe(false);
    expect(allowsInApp("{", "COMMENT")).toBe(true);
  });
});
