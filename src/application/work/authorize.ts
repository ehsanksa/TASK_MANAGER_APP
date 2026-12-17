import { can, type Action } from "@/domain/identity/permission";
import type { Role } from "@/domain/identity/role";
import { fail, ok, type Result } from "@/domain/shared/result";
import type { MembershipReader } from "@/application/work/ports";

export async function requirePermission(
  memberships: MembershipReader,
  organizationId: string,
  userId: string,
  action: Action
): Promise<Result<Role>> {
  const role = await memberships.findRole(organizationId, userId);
  if (!role || !can(role, action)) return fail("forbidden", "Forbidden");
  return ok(role);
}
