import { NextRequest, NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { DEFAULT_LIST_STATUSES, DEFAULT_LIST_VIEWS } from "@/domain/work/list-template";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { uniqueOrgSlug } from "@/lib/api-helpers";
import { grantOrInvite, parseEmails } from "@/lib/invites";

export async function POST(request: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json();
  const orgName = String(body.organizationName || body.orgName || "").trim();
  const workspaceName = String(body.workspaceName || "Company Workspace").trim();
  const size = body.size || null;
  if (!orgName) return NextResponse.json({ error: "Organization name required" }, { status: 400 });

  const slug = await uniqueOrgSlug(orgName);

  const org = await prisma.organization.create({
    data: {
      name: orgName,
      slug,
      size,
      logo: body.logo || null,
      ownerId: session.user.id,
      memberships: {
        create: {
          userId: session.user.id,
          role: Role.ORG_OWNER,
        },
      },
    },
  });

  const workspace = await prisma.workspace.create({
    data: {
      organizationId: org.id,
      name: workspaceName,
      color: "#6366F1",
      icon: "building-2",
    },
  });

  const space = await prisma.space.create({
    data: {
      workspaceId: workspace.id,
      name: "General",
      color: "#6366F1",
    },
  });

  const folder = await prisma.folder.create({
    data: {
      spaceId: space.id,
      name: "Getting Started",
    },
  });

  const list = await prisma.list.create({
    data: {
      folderId: folder.id,
      name: "Tasks",
      color: "#6366F1",
      statuses: { create: DEFAULT_LIST_STATUSES },
      views: { create: DEFAULT_LIST_VIEWS.map((view) => ({ ...view })) },
    },
  });

  const invites = parseEmails(body.inviteEmails ?? body.invites);
  let joined = 0;
  let pending = 0;
  for (const email of invites) {
    const result = await grantOrInvite({
      organizationId: org.id,
      email,
      role: Role.MEMBER,
      actorId: session.user.id,
      orgName: org.name,
    });
    if (result.status === "joined") joined += 1;
    if (result.status === "invited") pending += 1;
  }
  if (joined || pending) {
    await prisma.notification.create({
      data: {
        userId: session.user.id,
        orgId: org.id,
        type: "GENERAL",
        title: "Team invitations saved",
        body: `${joined} teammate${joined === 1 ? "" : "s"} joined now. ${pending} will join when they register.`,
        link: `/app/${org.id}/organization-settings/members`,
      },
    });
  }

  return NextResponse.json({
    orgId: org.id,
    organizationId: org.id,
    orgSlug: org.slug,
    role: Role.ORG_OWNER,
    workspaceId: workspace.id,
    listId: list.id,
    redirectPath: `/app/${org.id}/home`,
  });
}
