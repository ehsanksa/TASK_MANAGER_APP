export type OnboardingDraft = {
  organizationName: string;
  logo: string | null;
  size: string;
  workspaceName: string;
  workflowTemplate: string;
  inviteEmails: string;
};

const KEY = "tm-onboarding-draft";

const defaults: OnboardingDraft = {
  organizationName: "",
  logo: null,
  size: "Just me",
  workspaceName: "Company Workspace",
  workflowTemplate: "standard",
  inviteEmails: "",
};

export function readOnboardingDraft(): OnboardingDraft {
  if (typeof window === "undefined") return defaults;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return defaults;
    return { ...defaults, ...JSON.parse(raw) };
  } catch {
    return defaults;
  }
}

export function writeOnboardingDraft(partial: Partial<OnboardingDraft>) {
  if (typeof window === "undefined") return;
  const next = { ...readOnboardingDraft(), ...partial };
  window.localStorage.setItem(KEY, JSON.stringify(next));
}

export function clearOnboardingDraft() {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(KEY);
}
