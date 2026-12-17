import { ROLE_RANK, roleLabel, type Role } from "@/domain/identity/role";

export type Action = "view" | "create" | "edit" | "delete" | "assign" | "share" | "export" | "approve" | "manage";

const ACTION_MIN_ROLE: Record<Action, Role> = {
  view: "EXTERNAL_GUEST",
  create: "MEMBER",
  edit: "MEMBER",
  assign: "MEMBER",
  share: "TEAM_LEADER",
  export: "MEMBER",
  approve: "PROJECT_MANAGER",
  delete: "PROJECT_MANAGER",
  manage: "WORKSPACE_ADMIN",
};

export function hasRoleAtLeast(role: Role, minimum: Role) {
  return ROLE_RANK[role] >= ROLE_RANK[minimum];
}

export function can(role: Role, action: Action) {
  return hasRoleAtLeast(role, ACTION_MIN_ROLE[action]);
}

export { roleLabel };
