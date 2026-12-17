import type { Prisma } from "@prisma/client";

export function clampLimit(raw: string | null, fallback = 50, max = 100) {
  const parsed = Number(raw ?? "");
  if (!Number.isFinite(parsed) || parsed <= 0) return fallback;
  return Math.min(max, Math.floor(parsed));
}

export function slicePage<T extends { id: string }>(rows: T[], limit: number) {
  const page = rows.slice(0, limit);
  const nextCursor = rows.length > limit ? (page[page.length - 1]?.id ?? null) : null;
  return { page, nextCursor };
}

export function activeWorkspaceWhere(organizationId: string): Prisma.WorkspaceWhereInput {
  return { organizationId, archived: false };
}

export function activeSpaceWhere(organizationId: string): Prisma.SpaceWhereInput {
  return {
    archived: false,
    workspace: { organizationId, archived: false },
  };
}

export function activeFolderWhere(organizationId: string): Prisma.FolderWhereInput {
  return {
    archived: false,
    space: { archived: false, workspace: { organizationId, archived: false } },
  };
}

export function activeListWhere(organizationId: string): Prisma.ListWhereInput {
  return {
    archived: false,
    OR: [
      {
        folderId: null,
        space: { archived: false, workspace: { organizationId, archived: false } },
      },
      {
        folder: {
          archived: false,
          space: { archived: false, workspace: { organizationId, archived: false } },
        },
      },
    ],
  };
}

export function toPublicOrganization(org: {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  brandColor: string;
  createdAt: Date;
  updatedAt: Date;
}) {
  return {
    id: org.id,
    name: org.name,
    slug: org.slug,
    description: org.description,
    brandColor: org.brandColor,
    createdAt: org.createdAt.toISOString(),
    updatedAt: org.updatedAt.toISOString(),
  };
}

export function toPublicWorkspace(workspace: {
  id: string;
  name: string;
  description: string | null;
  icon: string;
  color: string;
  visibility: string;
  sortOrder: number;
  createdAt: Date;
  updatedAt: Date;
}) {
  return {
    id: workspace.id,
    name: workspace.name,
    description: workspace.description,
    icon: workspace.icon,
    color: workspace.color,
    visibility: workspace.visibility,
    sortOrder: workspace.sortOrder,
    createdAt: workspace.createdAt.toISOString(),
    updatedAt: workspace.updatedAt.toISOString(),
  };
}

export function toPublicSpace(space: {
  id: string;
  workspaceId: string;
  name: string;
  description: string | null;
  icon: string;
  color: string;
  sortOrder: number;
  createdAt: Date;
  updatedAt: Date;
}) {
  return {
    id: space.id,
    workspaceId: space.workspaceId,
    name: space.name,
    description: space.description,
    icon: space.icon,
    color: space.color,
    sortOrder: space.sortOrder,
    createdAt: space.createdAt.toISOString(),
    updatedAt: space.updatedAt.toISOString(),
  };
}

export function toPublicFolder(folder: {
  id: string;
  spaceId: string;
  parentId: string | null;
  name: string;
  description: string | null;
  sortOrder: number;
  createdAt: Date;
  updatedAt: Date;
}) {
  return {
    id: folder.id,
    spaceId: folder.spaceId,
    parentId: folder.parentId,
    name: folder.name,
    description: folder.description,
    sortOrder: folder.sortOrder,
    createdAt: folder.createdAt.toISOString(),
    updatedAt: folder.updatedAt.toISOString(),
  };
}

export function toPublicStatus(status: {
  id: string;
  name: string;
  color: string;
  category: string;
  sortOrder: number;
}) {
  return {
    id: status.id,
    name: status.name,
    color: status.color,
    category: status.category,
    sortOrder: status.sortOrder,
  };
}

export function toPublicList(list: {
  id: string;
  name: string;
  description: string | null;
  icon: string;
  color: string | null;
  spaceId: string | null;
  folderId: string | null;
  sortOrder: number;
  createdAt: Date;
  updatedAt: Date;
  statuses?: {
    id: string;
    name: string;
    color: string;
    category: string;
    sortOrder: number;
  }[];
}) {
  return {
    id: list.id,
    name: list.name,
    description: list.description,
    icon: list.icon,
    color: list.color,
    spaceId: list.spaceId,
    folderId: list.folderId,
    sortOrder: list.sortOrder,
    statuses: (list.statuses ?? []).map(toPublicStatus),
    createdAt: list.createdAt.toISOString(),
    updatedAt: list.updatedAt.toISOString(),
  };
}

export function toPublicMember(member: {
  role: string;
  user: {
    id: string;
    name: string;
    email: string;
    image: string | null;
    jobTitle: string | null;
  };
}) {
  return {
    id: member.user.id,
    name: member.user.name,
    email: member.user.email,
    image: member.user.image,
    jobTitle: member.user.jobTitle,
    role: member.role,
  };
}

export function toPublicComment(comment: {
  id: string;
  taskId: string;
  body: string;
  createdAt: Date;
  updatedAt: Date;
  author: { id: string; name: string; email: string };
}) {
  return {
    id: comment.id,
    taskId: comment.taskId,
    body: comment.body,
    author: {
      id: comment.author.id,
      name: comment.author.name,
      email: comment.author.email,
    },
    createdAt: comment.createdAt.toISOString(),
    updatedAt: comment.updatedAt.toISOString(),
  };
}

export function toPublicTimeEntry(entry: {
  id: string;
  userId: string;
  taskId: string | null;
  workDate: Date;
  minutes: number;
  note: string;
  createdAt: Date;
  updatedAt: Date;
}) {
  return {
    id: entry.id,
    userId: entry.userId,
    taskId: entry.taskId,
    workDate: entry.workDate.toISOString().slice(0, 10),
    minutes: entry.minutes,
    note: entry.note,
    createdAt: entry.createdAt.toISOString(),
    updatedAt: entry.updatedAt.toISOString(),
  };
}

export const commentAuthorSelect = { id: true, name: true, email: true } as const;

export const listInclude = {
  statuses: { orderBy: { sortOrder: "asc" as const } },
} as const;
