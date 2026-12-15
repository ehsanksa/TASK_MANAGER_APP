export const NOTIFICATION_ROWS = [
  { id: "assigned", label: "Task assigned" },
  { id: "updated", label: "Task updated" },
  { id: "mention", label: "Direct mention" },
  { id: "comment", label: "Comment reply" },
  { id: "due", label: "Due date reminder" },
] as const;

export type NotificationPrefKey = (typeof NOTIFICATION_ROWS)[number]["id"];

export type NotificationPref = { inApp: boolean; email: boolean };

export type NotificationPrefs = Record<NotificationPrefKey, NotificationPref>;

export const DEFAULT_NOTIFICATION_PREFS: NotificationPrefs = {
  assigned: { inApp: true, email: true },
  updated: { inApp: true, email: false },
  mention: { inApp: true, email: true },
  comment: { inApp: true, email: true },
  due: { inApp: true, email: true },
};

const TYPE_TO_PREF: Record<string, NotificationPrefKey> = {
  ASSIGNED: "assigned",
  STATUS_CHANGE: "updated",
  MENTION: "mention",
  COMMENT: "comment",
  DUE_SOON: "due",
  REMINDER: "due",
  APPROVAL: "updated",
  GENERAL: "assigned",
};

export function parseNotificationPrefs(raw: string | null | undefined): NotificationPrefs {
  const next: NotificationPrefs = {
    assigned: { ...DEFAULT_NOTIFICATION_PREFS.assigned },
    updated: { ...DEFAULT_NOTIFICATION_PREFS.updated },
    mention: { ...DEFAULT_NOTIFICATION_PREFS.mention },
    comment: { ...DEFAULT_NOTIFICATION_PREFS.comment },
    due: { ...DEFAULT_NOTIFICATION_PREFS.due },
  };
  if (!raw) return next;
  try {
    const parsed = JSON.parse(raw) as Partial<NotificationPrefs>;
    for (const row of NOTIFICATION_ROWS) {
      const value = parsed[row.id];
      if (!value || typeof value !== "object") continue;
      next[row.id] = {
        inApp: value.inApp !== false,
        email: !!value.email,
      };
    }
  } catch {
    return next;
  }
  return next;
}

export function allowsInApp(raw: string | null | undefined, type: string) {
  const key = TYPE_TO_PREF[type] ?? "assigned";
  return parseNotificationPrefs(raw)[key].inApp;
}
