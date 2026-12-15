import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireOrgMembership } from "@/lib/api-helpers";
import { activeOrgTaskWhere } from "@/lib/org-tasks";
import { isDueToday, isOverdue } from "@/lib/utils";

type RouteContext = { params: Promise<{ whiteboardId: string }> };

export async function GET(request: Request, context: RouteContext) {
  const { whiteboardId } = await context.params;
  const orgId = new URL(request.url).searchParams.get("orgId") || "";
  if (!orgId) return NextResponse.json({ error: "orgId is required" }, { status: 400 });

  const access = await requireOrgMembership(orgId, "view");
  if ("error" in access) return access.error;

  const board = await prisma.whiteboard.findFirst({
    where: { id: whiteboardId, organizationId: orgId, archived: false },
    select: { id: true },
  });
  if (!board) return NextResponse.json({ error: "Whiteboard not found" }, { status: 404 });

  const tasks = await prisma.task.findMany({
    where: { ...activeOrgTaskWhere(orgId), parentId: null },
    select: { dueDate: true, completedAt: true },
  });
  const open = tasks.filter((task) => !task.completedAt);
  return NextResponse.json({
    open: open.length,
    overdue: open.filter((task) => isOverdue(task.dueDate, false)).length,
    dueToday: open.filter((task) => isDueToday(task.dueDate)).length,
  });
}
