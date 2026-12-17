export const ROLES = [
  "SUPER_ADMIN",
  "ORG_OWNER",
  "ADMINISTRATOR",
  "WORKSPACE_ADMIN",
  "SPACE_ADMIN",
  "DEPARTMENT_MANAGER",
  "PROJECT_MANAGER",
  "TEAM_LEADER",
  "MEMBER",
  "EXTERNAL_GUEST",
] as const;

export type Role = (typeof ROLES)[number];

export const ROLE_RANK: Record<Role, number> = {
  SUPER_ADMIN: 100,
  ORG_OWNER: 90,
  ADMINISTRATOR: 80,
  WORKSPACE_ADMIN: 70,
  SPACE_ADMIN: 60,
  DEPARTMENT_MANAGER: 50,
  PROJECT_MANAGER: 40,
  TEAM_LEADER: 30,
  MEMBER: 20,
  EXTERNAL_GUEST: 10,
};

export function roleLabel(role: Role) {
  return role
    .toLowerCase()
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}
