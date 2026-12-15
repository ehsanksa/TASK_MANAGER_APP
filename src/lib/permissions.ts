import { Role } from "@prisma/client";

const ROLE_RANK: Record<Role, number> = {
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

export type Action =
  | "view"
  | "create"
  | "edit"
  | "delete"
  | "assign"
  | "share"
  | "export"
  | "approve"
  | "manage";

const ACTION_MIN_ROLE: Record<Action, Role> = {
  view: Role.EXTERNAL_GUEST,
  create: Role.MEMBER,
  edit: Role.MEMBER,
  assign: Role.MEMBER,
  share: Role.TEAM_LEADER,
  export: Role.MEMBER,
  approve: Role.PROJECT_MANAGER,
  delete: Role.PROJECT_MANAGER,
  manage: Role.WORKSPACE_ADMIN,
};

export function hasRoleAtLeast(role: Role, minimum: Role) {
  return ROLE_RANK[role] >= ROLE_RANK[minimum];
}

export function can(role: Role, action: Action) {
  return hasRoleAtLeast(role, ACTION_MIN_ROLE[action]);
}

export function roleLabel(role: Role) {
  return role
    .toLowerCase()
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}
