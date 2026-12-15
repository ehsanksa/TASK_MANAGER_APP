import type { Prisma } from "@prisma/client";

export function activeOrgTaskWhere(orgId: string): Prisma.TaskWhereInput {
  return {
    archived: false,
    list: {
      archived: false,
      OR: [
        {
          folderId: null,
          space: { archived: false, workspace: { organizationId: orgId, archived: false } },
        },
        {
          folder: {
            archived: false,
            space: { archived: false, workspace: { organizationId: orgId, archived: false } },
          },
        },
      ],
    },
  };
}
