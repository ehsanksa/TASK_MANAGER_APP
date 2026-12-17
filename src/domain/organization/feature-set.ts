export const FEATURES = {
  home: true,
  inbox: true,
  myTasks: true,
  workspaces: true,
  calendar: true,
  dashboards: true,
  documents: true,
  chat: true,
  timesheets: true,
  goals: true,
  whiteboards: true,
  forms: true,
  teams: true,
  settings: true,
  timeTracking: true,
  automations: false,
  approvals: false,
  gantt: true,
  timeline: true,
  workload: false,
  mindMap: false,
  ai: false,
  integrations: false,
  admin: false,
} as const;

export type FeatureKey = keyof typeof FEATURES;

export function isFeatureEnabled(key: FeatureKey) {
  return FEATURES[key];
}
