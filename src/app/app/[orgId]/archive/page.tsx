import Link from "next/link";
import { requireOrgAccess } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { formatDate } from "@/lib/utils";
import { ArchiveList, type ArchiveItem } from "@/components/archive/archive-list";

const TABS = [
  { id: "tasks", label: "Tasks" },
  { id: "hierarchy", label: "Workspaces" },
  { id: "documents", label: "Documents" },
  { id: "other", label: "Other" },
];

export default async function ArchivePage({
  params,
  searchParams,
}: {
  params: Promise<{ orgId: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  const { orgId } = await params;
  const { tab = "tasks" } = await searchParams;
  await requireOrgAccess(orgId);

  const orgList = {
    OR: [
      { folder: { space: { workspace: { organizationId: orgId } } } },
      { space: { workspace: { organizationId: orgId } } },
    ],
  };

  let items: ArchiveItem[] = [];

  if (tab === "hierarchy") {
    const [workspaces, spaces, folders, lists] = await Promise.all([
      prisma.workspace.findMany({
        where: { organizationId: orgId, archived: true },
        orderBy: { updatedAt: "desc" },
        take: 100,
      }),
      prisma.space.findMany({
        where: { archived: true, workspace: { organizationId: orgId } },
        include: { workspace: true },
        orderBy: { updatedAt: "desc" },
        take: 100,
      }),
      prisma.folder.findMany({
        where: { archived: true, space: { workspace: { organizationId: orgId } } },
        include: { space: true },
        orderBy: { updatedAt: "desc" },
        take: 100,
      }),
      prisma.list.findMany({
        where: { archived: true, ...orgList },
        orderBy: { updatedAt: "desc" },
        take: 100,
      }),
    ]);
    items = [
      ...workspaces.map((item) => ({
        id: item.id,
        name: item.name,
        detail: `Workspace · archived ${formatDate(item.updatedAt) ?? ""}`,
        restoreUrl: `/api/workspaces/${item.id}`,
        restoreBody: { archived: false },
      })),
      ...spaces.map((item) => ({
        id: item.id,
        name: item.name,
        detail: `Space · ${item.workspace.name}`,
        restoreUrl: `/api/spaces/${item.id}`,
        restoreBody: { archived: false },
      })),
      ...folders.map((item) => ({
        id: item.id,
        name: item.name,
        detail: `Folder · ${item.space.name}`,
        restoreUrl: `/api/folders/${item.id}`,
        restoreBody: { archived: false },
      })),
      ...lists.map((item) => ({
        id: item.id,
        name: item.name,
        detail: "List",
        restoreUrl: `/api/lists/${item.id}`,
        restoreBody: { archived: false },
      })),
    ];
  } else if (tab === "documents") {
    const documents = await prisma.document.findMany({
      where: { organizationId: orgId, archived: true },
      orderBy: { updatedAt: "desc" },
      take: 100,
    });
    items = documents.map((item) => ({
      id: item.id,
      name: item.title,
      detail: `Document · archived ${formatDate(item.updatedAt) ?? ""}`,
      restoreUrl: `/api/documents/${item.id}`,
      restoreBody: { orgId, archived: false },
    }));
  } else if (tab === "other") {
    const [channels, goals, boards, forms] = await Promise.all([
      prisma.channel.findMany({ where: { organizationId: orgId, archived: true }, orderBy: { updatedAt: "desc" }, take: 50 }),
      prisma.goal.findMany({ where: { organizationId: orgId, archived: true }, orderBy: { updatedAt: "desc" }, take: 50 }),
      prisma.whiteboard.findMany({ where: { organizationId: orgId, archived: true }, orderBy: { updatedAt: "desc" }, take: 50 }),
      prisma.form.findMany({ where: { organizationId: orgId, archived: true }, orderBy: { updatedAt: "desc" }, take: 50 }),
    ]);
    items = [
      ...channels.map((item) => ({
        id: item.id,
        name: item.name,
        detail: "Channel",
        restoreUrl: `/api/channels/${item.id}`,
        restoreBody: { orgId, archived: false },
      })),
      ...goals.map((item) => ({
        id: item.id,
        name: item.title,
        detail: "Goal",
        restoreUrl: `/api/goals/${item.id}`,
        restoreBody: { orgId, archived: false },
      })),
      ...boards.map((item) => ({
        id: item.id,
        name: item.title,
        detail: "Whiteboard",
        restoreUrl: `/api/whiteboards/${item.id}`,
        restoreBody: { orgId, archived: false },
      })),
      ...forms.map((item) => ({
        id: item.id,
        name: item.title,
        detail: "Form",
        restoreUrl: `/api/forms/${item.id}`,
        restoreBody: { orgId, archived: false },
      })),
    ];
  } else {
    const tasks = await prisma.task.findMany({
      where: { archived: true, list: orgList },
      include: { list: { select: { name: true, archived: true } } },
      orderBy: { updatedAt: "desc" },
      take: 200,
    });
    items = tasks.map((task) => ({
      id: task.id,
      name: task.title,
      detail: `${task.list.name}${task.list.archived ? " · list is also archived" : ""} · ${formatDate(task.updatedAt) ?? ""}`,
      href: `/app/${orgId}/tasks/${task.id}`,
      restoreUrl: `/api/tasks/${task.id}`,
      restoreBody: { archived: false },
    }));
  }

  const current = TABS.some((item) => item.id === tab) ? tab : "tasks";

  return (
    <div className="mx-auto max-w-4xl space-y-4 p-4 md:p-6 animate-fade-in">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Archive</h1>
        <p className="text-sm text-muted-foreground">Restore records that were archived in this organization.</p>
      </div>
      <div className="flex flex-wrap gap-2">
        {TABS.map((item) => (
          <Link
            key={item.id}
            href={`/app/${orgId}/archive?tab=${item.id}`}
            className={`rounded-md px-3 py-1.5 text-sm ${
              current === item.id ? "bg-accent text-accent-foreground" : "border border-border bg-card hover:bg-muted"
            }`}
          >
            {item.label}
          </Link>
        ))}
      </div>
      <ArchiveList items={items} />
    </div>
  );
}
