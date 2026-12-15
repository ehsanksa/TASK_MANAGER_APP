import { NextResponse } from "next/server";
import { z } from "zod";
import type { Action } from "@/lib/permissions";
import { requireOrgMembership } from "@/lib/api-helpers";

export const hierarchyPatchSchema = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  description: z.string().max(2000).nullable().optional(),
  color: z.string().trim().max(20).optional(),
  archived: z.boolean().optional(),
});

export async function authorizeHierarchy(orgId: string | null, data: z.infer<typeof hierarchyPatchSchema>) {
  if (!orgId) {
    return { error: NextResponse.json({ error: "Not found" }, { status: 404 }) } as const;
  }
  const action: Action = data.archived ? "delete" : "edit";
  const access = await requireOrgMembership(orgId, action);
  if ("error" in access) return access;
  return { access } as const;
}
