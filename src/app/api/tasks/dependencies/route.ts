import { NextResponse } from "next/server";
import { z } from "zod";
import { work } from "@/infrastructure/composition/work";
import { domainErrorStatus } from "@/interfaces/http/domain-error";
import { requireOrgMembership } from "@/lib/api-helpers";

const schema = z.object({
  orgId: z.string().min(1),
  blockerId: z.string().min(1),
  blockedId: z.string().min(1),
});

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid dependency" }, { status: 400 });
  }
  const access = await requireOrgMembership(parsed.data.orgId, "edit");
  if ("error" in access) return access.error;

  const linked = await work.linkTasks({
    organizationId: parsed.data.orgId,
    actorId: access.session.user.id,
    blockerId: parsed.data.blockerId,
    blockedId: parsed.data.blockedId,
  });
  if (!linked.ok) {
    return NextResponse.json({ error: linked.error.message }, { status: domainErrorStatus(linked.error) });
  }
  return NextResponse.json(linked.value, { status: 201 });
}

export async function DELETE(request: Request) {
  const url = new URL(request.url);
  const parsed = schema.safeParse({
    orgId: url.searchParams.get("orgId") || "",
    blockerId: url.searchParams.get("blockerId") || "",
    blockedId: url.searchParams.get("blockedId") || "",
  });
  if (!parsed.success) return NextResponse.json({ error: "Invalid dependency" }, { status: 400 });
  const access = await requireOrgMembership(parsed.data.orgId, "edit");
  if ("error" in access) return access.error;

  const removed = await work.unlinkTasks({
    organizationId: parsed.data.orgId,
    actorId: access.session.user.id,
    blockerId: parsed.data.blockerId,
    blockedId: parsed.data.blockedId,
  });
  if (!removed.ok) {
    return NextResponse.json({ error: removed.error.message }, { status: domainErrorStatus(removed.error) });
  }
  return NextResponse.json({ ok: true });
}
