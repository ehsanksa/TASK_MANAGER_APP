import type { Role } from "@prisma/client";
import { db } from "./database";

export async function seedWorkspace(options?: { role?: Role; email?: string; name?: string }) {
  const user = await db.user.create({
    data: {
      email: options?.email ?? `owner-${Date.now()}@example.com`,
      name: options?.name ?? "Owner",
      passwordHash: "hash",
    },
  });
  const org = await db.organization.create({
    data: { name: "Acme", slug: `acme-${user.id}`, ownerId: user.id },
  });
  await db.membership.create({
    data: { userId: user.id, organizationId: org.id, role: options?.role ?? "ORG_OWNER" },
  });
  const workspace = await db.workspace.create({
    data: { organizationId: org.id, name: "Delivery" },
  });
  const space = await db.space.create({
    data: { workspaceId: workspace.id, name: "Product" },
  });
  const list = await db.list.create({
    data: { spaceId: space.id, name: "Sprint" },
  });
  const todo = await db.status.create({
    data: { listId: list.id, name: "To Do", category: "NOT_STARTED", sortOrder: 0 },
  });
  const done = await db.status.create({
    data: { listId: list.id, name: "Completed", category: "DONE", sortOrder: 1, color: "#16A34A" },
  });
  return { user, org, workspace, space, list, todo, done };
}
