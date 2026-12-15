import { prisma } from "@/lib/prisma";

export async function getOrgHierarchy(organizationId: string) {
  const workspaces = await prisma.workspace.findMany({
    where: { organizationId, archived: false },
    orderBy: { sortOrder: "asc" },
    include: {
      spaces: {
        where: { archived: false },
        orderBy: { sortOrder: "asc" },
        include: {
          folders: {
            where: { archived: false, parentId: null },
            orderBy: { sortOrder: "asc" },
            include: {
              lists: {
                where: { archived: false },
                orderBy: { sortOrder: "asc" },
              },
              children: {
                where: { archived: false },
                orderBy: { sortOrder: "asc" },
                include: {
                  lists: {
                    where: { archived: false },
                    orderBy: { sortOrder: "asc" },
                  },
                },
              },
            },
          },
          lists: {
            where: { archived: false, folderId: null },
            orderBy: { sortOrder: "asc" },
          },
        },
      },
    },
  });
  return workspaces;
}

export async function getListBreadcrumb(listId: string) {
  const list = await prisma.list.findUnique({
    where: { id: listId },
    include: {
      folder: {
        include: {
          space: {
            include: { workspace: true },
          },
          parent: true,
        },
      },
      space: {
        include: { workspace: true },
      },
    },
  });
  if (!list) return null;

  const space = list.folder?.space ?? list.space;
  const workspace = space?.workspace;

  return {
    list,
    folder: list.folder,
    space,
    workspace,
  };
}

/** Safe user fields for API/UI payloads — never include passwordHash or auth tokens. */
export const publicUserSelect = {
  id: true,
  name: true,
  email: true,
  image: true,
  jobTitle: true,
} as const;

export const taskInclude = {
  status: true,
  assignees: { include: { user: { select: publicUserSelect } } },
  creator: { select: publicUserSelect },
  subtasks: {
    include: {
      status: true,
      assignees: { include: { user: { select: publicUserSelect } } },
    },
    orderBy: { sortOrder: "asc" as const },
  },
  checklists: {
    include: { items: { orderBy: { sortOrder: "asc" as const } } },
    orderBy: { sortOrder: "asc" as const },
  },
  comments: {
    include: { author: { select: publicUserSelect } },
    orderBy: { createdAt: "asc" as const },
  },
  activities: {
    include: { actor: { select: publicUserSelect } },
    orderBy: { createdAt: "desc" as const },
    take: 50,
  },
  list: {
    include: {
      statuses: { orderBy: { sortOrder: "asc" as const } },
      folder: {
        include: {
          space: { include: { workspace: true } },
        },
      },
      space: { include: { workspace: true } },
    },
  },
} as const;
