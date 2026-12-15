import { PrismaClient, Priority, Role, StatusCategory } from "@prisma/client";
import { hash } from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  const demoPassword = process.env.SEED_DEMO_PASSWORD;
  if (!demoPassword) {
    throw new Error(
      "SEED_DEMO_PASSWORD is required to seed demo accounts. Set it in your environment (never commit the value)."
    );
  }
  const demoEmail = process.env.SEED_DEMO_EMAIL || "james@taskmanager.demo";

  await prisma.timeEntry.deleteMany();
  await prisma.notification.deleteMany();
  await prisma.activity.deleteMany();
  await prisma.comment.deleteMany();
  await prisma.checklistItem.deleteMany();
  await prisma.checklist.deleteMany();
  await prisma.taskAssignee.deleteMany();
  await prisma.task.deleteMany();
  await prisma.status.deleteMany();
  await prisma.savedView.deleteMany();
  await prisma.list.deleteMany();
  await prisma.folder.deleteMany();
  await prisma.space.deleteMany();
  await prisma.workspace.deleteMany();
  await prisma.teamMember.deleteMany();
  await prisma.team.deleteMany();
  await prisma.membership.deleteMany();
  await prisma.favorite.deleteMany();
  await prisma.document.deleteMany();
  await prisma.chatMessage.deleteMany();
  await prisma.channel.deleteMany();
  await prisma.formSubmission.deleteMany();
  await prisma.formField.deleteMany();
  await prisma.form.deleteMany();
  await prisma.whiteboardNote.deleteMany();
  await prisma.whiteboard.deleteMany();
  await prisma.goal.deleteMany();
  await prisma.invitation.deleteMany();
  await prisma.verificationToken.deleteMany();
  await prisma.session.deleteMany();
  await prisma.account.deleteMany();
  await prisma.organization.deleteMany();
  await prisma.user.deleteMany();

  const passwordHash = await hash(demoPassword, 10);

  const james = await prisma.user.create({
    data: {
      email: demoEmail,
      name: "James Doe",
      passwordHash,
      jobTitle: "Organization Owner",
      theme: "system",
    },
  });
  const sarah = await prisma.user.create({
    data: {
      email: "sarah@taskmanager.demo",
      name: "Sarah Chen",
      passwordHash,
      jobTitle: "Project Manager",
    },
  });
  const marcus = await prisma.user.create({
    data: {
      email: "marcus@taskmanager.demo",
      name: "Marcus Rivera",
      passwordHash,
      jobTitle: "Engineer",
    },
  });
  const aisha = await prisma.user.create({
    data: {
      email: "aisha@taskmanager.demo",
      name: "Aisha Patel",
      passwordHash,
      jobTitle: "Designer",
    },
  });
  const guest = await prisma.user.create({
    data: {
      email: "guest@taskmanager.demo",
      name: "External Guest",
      passwordHash,
      jobTitle: "Contractor",
    },
  });

  const org = await prisma.organization.create({
    data: {
      name: "Acme Operations",
      slug: "acme-operations",
      description: "Demo organization for Task Manager",
      size: "11-50",
      ownerId: james.id,
      brandColor: "#6366F1",
    },
  });

  const memberships = [
    { userId: james.id, role: Role.ORG_OWNER },
    { userId: sarah.id, role: Role.PROJECT_MANAGER },
    { userId: marcus.id, role: Role.MEMBER },
    { userId: aisha.id, role: Role.MEMBER },
    { userId: guest.id, role: Role.EXTERNAL_GUEST },
  ];
  for (const m of memberships) {
    await prisma.membership.create({
      data: { organizationId: org.id, userId: m.userId, role: m.role },
    });
  }

  const opsTeam = await prisma.team.create({
    data: {
      organizationId: org.id,
      name: "Core Delivery",
      description: "Primary product delivery team",
      icon: "users",
    },
  });
  for (const userId of [james.id, sarah.id, marcus.id, aisha.id]) {
    await prisma.teamMember.create({ data: { teamId: opsTeam.id, userId } });
  }

  const companyWs = await prisma.workspace.create({
    data: {
      organizationId: org.id,
      name: "Company Workspace",
      description: "Shared operational workspace",
      icon: "building-2",
      color: "#6366F1",
      sortOrder: 0,
    },
  });
  const personalWs = await prisma.workspace.create({
    data: {
      organizationId: org.id,
      name: "Personal Workspace",
      description: "Private planning space",
      icon: "user",
      color: "#0EA5E9",
      sortOrder: 1,
      visibility: "PRIVATE",
    },
  });

  const operations = await prisma.space.create({
    data: {
      workspaceId: companyWs.id,
      name: "Operations",
      icon: "cog",
      color: "#6366F1",
      sortOrder: 0,
    },
  });
  const marketing = await prisma.space.create({
    data: {
      workspaceId: companyWs.id,
      name: "Marketing",
      icon: "megaphone",
      color: "#EC4899",
      sortOrder: 1,
    },
  });
  const personalSpace = await prisma.space.create({
    data: {
      workspaceId: personalWs.id,
      name: "My Work",
      icon: "inbox",
      color: "#0EA5E9",
      sortOrder: 0,
    },
  });

  const projectAlpha = await prisma.folder.create({
    data: {
      spaceId: operations.id,
      name: "Project Alpha",
      description: "Q4 platform delivery",
      icon: "folder",
      sortOrder: 0,
    },
  });
  const projectBeta = await prisma.folder.create({
    data: {
      spaceId: operations.id,
      name: "Project Beta",
      description: "Infrastructure improvements",
      icon: "folder",
      sortOrder: 1,
    },
  });
  const campaigns = await prisma.folder.create({
    data: {
      spaceId: marketing.id,
      name: "Campaigns",
      icon: "folder",
      sortOrder: 0,
    },
  });

  async function createListWithStatuses(
    name: string,
    opts: { folderId?: string; spaceId?: string; color?: string; sortOrder?: number }
  ) {
    const list = await prisma.list.create({
      data: {
        name,
        folderId: opts.folderId,
        spaceId: opts.spaceId,
        color: opts.color,
        sortOrder: opts.sortOrder ?? 0,
        icon: "list",
      },
    });
    const statuses = [
      { name: "To Do", color: "#64748B", category: StatusCategory.NOT_STARTED, sortOrder: 0 },
      { name: "In Progress", color: "#2563EB", category: StatusCategory.ACTIVE, sortOrder: 1 },
      { name: "Review", color: "#F59E0B", category: StatusCategory.ACTIVE, sortOrder: 2 },
      { name: "Completed", color: "#16A34A", category: StatusCategory.DONE, sortOrder: 3 },
    ];
    const created = [];
    for (const s of statuses) {
      created.push(
        await prisma.status.create({
          data: { listId: list.id, ...s },
        })
      );
    }
    await prisma.savedView.createMany({
      data: [
        { listId: list.id, name: "List", type: "list", isDefault: true },
        { listId: list.id, name: "Board", type: "board" },
        { listId: list.id, name: "Table", type: "table" },
      ],
    });
    return { list, statuses: created };
  }

  const development = await createListWithStatuses("Development", {
    folderId: projectAlpha.id,
    color: "#6366F1",
    sortOrder: 0,
  });
  const design = await createListWithStatuses("Design", {
    folderId: projectAlpha.id,
    color: "#EC4899",
    sortOrder: 1,
  });
  const testing = await createListWithStatuses("Testing", {
    folderId: projectAlpha.id,
    color: "#16A34A",
    sortOrder: 2,
  });
  const infra = await createListWithStatuses("Infrastructure", {
    folderId: projectBeta.id,
    color: "#0EA5E9",
    sortOrder: 0,
  });
  const springCampaign = await createListWithStatuses("Spring Campaign", {
    folderId: campaigns.id,
    color: "#F59E0B",
    sortOrder: 0,
  });
  const personalList = await createListWithStatuses("Personal Tasks", {
    spaceId: personalSpace.id,
    color: "#0EA5E9",
    sortOrder: 0,
  });

  const now = new Date();
  const day = (n: number) => new Date(now.getTime() + n * 86400000);

  type TaskSeed = {
    list: typeof development;
    title: string;
    statusIndex: number;
    priority: Priority;
    assignees: string[];
    due?: Date;
    start?: Date;
    description?: string;
    tags?: string[];
    creatorId?: string;
    subtasks?: string[];
    checklist?: string[];
  };

  const taskSeeds: TaskSeed[] = [
    {
      list: development,
      title: "Prepare requirements",
      statusIndex: 0,
      priority: Priority.HIGH,
      assignees: [sarah.id],
      due: day(-1),
      description: "Gather and document functional requirements for Project Alpha.",
      tags: ["planning"],
      checklist: ["Interview stakeholders", "Draft requirements doc", "Share for review"],
    },
    {
      list: development,
      title: "Create project plan",
      statusIndex: 0,
      priority: Priority.NORMAL,
      assignees: [james.id, sarah.id],
      due: day(0),
      description: "Define milestones, owners, and delivery dates.",
      tags: ["planning"],
    },
    {
      list: development,
      title: "Develop dashboard interface",
      statusIndex: 1,
      priority: Priority.HIGH,
      assignees: [marcus.id],
      due: day(2),
      start: day(-3),
      description: "Build the personal home dashboard with KPI widgets.",
      tags: ["frontend"],
      subtasks: ["Wireframe widgets", "Implement KPI cards", "Add agenda panel"],
    },
    {
      list: development,
      title: "Configure database",
      statusIndex: 1,
      priority: Priority.NORMAL,
      assignees: [marcus.id],
      due: day(1),
      description: "Set up schema, migrations, and seed data.",
      tags: ["backend"],
    },
    {
      list: development,
      title: "Review interface",
      statusIndex: 2,
      priority: Priority.NORMAL,
      assignees: [aisha.id, sarah.id],
      due: day(3),
      tags: ["review"],
    },
    {
      list: development,
      title: "Initialize project",
      statusIndex: 3,
      priority: Priority.LOW,
      assignees: [james.id],
      due: day(-5),
      description: "Repository bootstrap and tooling setup.",
      tags: ["setup"],
    },
    {
      list: design,
      title: "Design system tokens",
      statusIndex: 1,
      priority: Priority.HIGH,
      assignees: [aisha.id],
      due: day(0),
      description: "Define color, type, and spacing tokens.",
      tags: ["design-system"],
    },
    {
      list: design,
      title: "Task drawer mockups",
      statusIndex: 2,
      priority: Priority.NORMAL,
      assignees: [aisha.id],
      due: day(4),
      tags: ["ux"],
    },
    {
      list: design,
      title: "Icon set audit",
      statusIndex: 0,
      priority: Priority.LOW,
      assignees: [aisha.id],
      due: day(7),
    },
    {
      list: testing,
      title: "Write acceptance criteria",
      statusIndex: 1,
      priority: Priority.HIGH,
      assignees: [sarah.id],
      due: day(1),
    },
    {
      list: testing,
      title: "Regression test suite",
      statusIndex: 0,
      priority: Priority.NORMAL,
      assignees: [marcus.id],
      due: day(8),
    },
    {
      list: testing,
      title: "Submit final report",
      statusIndex: 0,
      priority: Priority.URGENT,
      assignees: [james.id],
      due: day(-2),
      description: "Compile delivery report for stakeholders.",
    },
    {
      list: infra,
      title: "CI pipeline hardening",
      statusIndex: 1,
      priority: Priority.HIGH,
      assignees: [marcus.id],
      due: day(5),
    },
    {
      list: infra,
      title: "Backup policy draft",
      statusIndex: 0,
      priority: Priority.NORMAL,
      assignees: [james.id],
      due: day(10),
    },
    {
      list: springCampaign,
      title: "Landing page copy",
      statusIndex: 1,
      priority: Priority.NORMAL,
      assignees: [aisha.id, sarah.id],
      due: day(2),
    },
    {
      list: springCampaign,
      title: "Campaign analytics setup",
      statusIndex: 0,
      priority: Priority.HIGH,
      assignees: [sarah.id],
      due: day(6),
    },
    {
      list: personalList,
      title: "Weekly status report",
      statusIndex: 0,
      priority: Priority.NORMAL,
      assignees: [james.id],
      due: day(0),
      creatorId: james.id,
    },
    {
      list: personalList,
      title: "Review pending request",
      statusIndex: 0,
      priority: Priority.HIGH,
      assignees: [james.id],
      due: day(-1),
    },
    {
      list: personalList,
      title: "Schedule project review",
      statusIndex: 0,
      priority: Priority.NORMAL,
      assignees: [james.id],
      due: day(4),
    },
    {
      list: development,
      title: "Update task estimates",
      statusIndex: 0,
      priority: Priority.NORMAL,
      assignees: [marcus.id, sarah.id],
      due: day(0),
    },
    {
      list: development,
      title: "Complete project documentation",
      statusIndex: 1,
      priority: Priority.HIGH,
      assignees: [sarah.id],
      due: day(0),
      description: "Finish operator docs for the release.",
    },
    {
      list: development,
      title: "Review team progress",
      statusIndex: 0,
      priority: Priority.NORMAL,
      assignees: [james.id],
      due: day(0),
    },
    {
      list: design,
      title: "Approve design system",
      statusIndex: 0,
      priority: Priority.HIGH,
      assignees: [james.id],
      due: day(3),
    },
    {
      list: development,
      title: "Prepare monthly report",
      statusIndex: 0,
      priority: Priority.NORMAL,
      assignees: [sarah.id],
      due: day(5),
    },
  ];

  for (const [index, seed] of taskSeeds.entries()) {
    const status = seed.list.statuses[seed.statusIndex];
    const task = await prisma.task.create({
      data: {
        listId: seed.list.list.id,
        statusId: status.id,
        title: seed.title,
        description: seed.description,
        priority: seed.priority,
        dueDate: seed.due,
        startDate: seed.start,
        tags: JSON.stringify(seed.tags ?? []),
        sortOrder: index,
        creatorId: seed.creatorId ?? james.id,
        completedAt: status.category === StatusCategory.DONE ? day(-4) : null,
        progress: status.category === StatusCategory.DONE ? 100 : status.category === StatusCategory.ACTIVE ? 45 : 0,
      },
    });

    for (const userId of seed.assignees) {
      await prisma.taskAssignee.create({ data: { taskId: task.id, userId } });
    }

    if (seed.subtasks?.length) {
      for (const [i, title] of seed.subtasks.entries()) {
        await prisma.task.create({
          data: {
            listId: seed.list.list.id,
            statusId: seed.list.statuses[0].id,
            parentId: task.id,
            title,
            sortOrder: i,
            creatorId: james.id,
            priority: Priority.NORMAL,
          },
        });
      }
    }

    if (seed.checklist?.length) {
      const checklist = await prisma.checklist.create({
        data: { taskId: task.id, name: "Checklist" },
      });
      for (const [i, text] of seed.checklist.entries()) {
        await prisma.checklistItem.create({
          data: {
            checklistId: checklist.id,
            text,
            completed: i === 0,
            sortOrder: i,
          },
        });
      }
    }

    await prisma.activity.create({
      data: {
        taskId: task.id,
        orgId: org.id,
        actorId: james.id,
        action: "created",
        details: JSON.stringify({ title: seed.title }),
      },
    });
  }

  await prisma.comment.create({
    data: {
      taskId: (await prisma.task.findFirst({ where: { title: "Develop dashboard interface" } }))!.id,
      authorId: sarah.id,
      body: "Looks great so far — can we add an overdue KPI drill-down?",
    },
  });
  await prisma.comment.create({
    data: {
      taskId: (await prisma.task.findFirst({ where: { title: "Develop dashboard interface" } }))!.id,
      authorId: marcus.id,
      body: "Yes — clicking the card will open My Tasks filtered to overdue.",
    },
  });

  const notifications = [
    {
      userId: james.id,
      type: "ASSIGNED" as const,
      title: "You were assigned to Review team progress",
      body: "Sarah Chen assigned you on Project Alpha / Development",
      link: "/my-tasks",
    },
    {
      userId: james.id,
      type: "MENTION" as const,
      title: "Marcus mentioned you",
      body: "In Develop dashboard interface",
      link: "/my-tasks",
      read: false,
    },
    {
      userId: james.id,
      type: "COMMENT" as const,
      title: "New comment on Design system tokens",
      body: "Aisha Patel left a comment",
      link: "/my-tasks",
    },
    {
      userId: james.id,
      type: "DUE_SOON" as const,
      title: "Due today: Weekly status report",
      body: "Personal Workspace",
      link: "/my-tasks",
    },
    {
      userId: sarah.id,
      type: "ASSIGNED" as const,
      title: "You were assigned to Complete project documentation",
      body: "Due today",
      link: "/my-tasks",
    },
  ];
  for (const n of notifications) {
    await prisma.notification.create({
      data: { ...n, orgId: org.id },
    });
  }

  await prisma.favorite.create({
    data: { userId: james.id, targetType: "list", targetId: development.list.id },
  });
  await prisma.favorite.create({
    data: { userId: james.id, targetType: "list", targetId: personalList.list.id },
  });

  await prisma.document.createMany({
    data: [
      {
        organizationId: org.id,
        authorId: james.id,
        title: "How we run the week",
        body: "Monday planning, Wednesday check-in, Friday status. Keep decisions in the task that owns the work.",
      },
      {
        organizationId: org.id,
        authorId: sarah.id,
        title: "Project Alpha notes",
        body: "Requirements live on the Development list. Milestone dates are confirmed before the review.",
      },
    ],
  });

  const general = await prisma.channel.create({
    data: {
      organizationId: org.id,
      name: "General",
      createdById: james.id,
    },
  });
  await prisma.chatMessage.create({
    data: {
      channelId: general.id,
      authorId: james.id,
      body: "Use this channel for organization-wide updates.",
    },
  });

  const plan = await prisma.task.findFirst({ where: { title: "Create project plan" } });
  if (plan) {
    const today = new Date();
    await prisma.timeEntry.create({
      data: {
        organizationId: org.id,
        userId: james.id,
        taskId: plan.id,
        workDate: new Date(Date.UTC(today.getFullYear(), today.getMonth(), today.getDate())),
        minutes: 90,
        note: "Planning",
      },
    });
  }

  await prisma.goal.create({
    data: {
      organizationId: org.id,
      ownerId: james.id,
      title: "Ship Project Alpha",
      description: "Close the delivery checklist.",
      target: 10,
      current: 4,
      unit: "tasks",
    },
  });
  const planningBoard = await prisma.whiteboard.create({
    data: { organizationId: org.id, authorId: james.id, title: "Planning board" },
  });
  await prisma.whiteboardNote.create({
    data: { whiteboardId: planningBoard.id, text: "Keep decisions on the task.", x: 12, y: 16 },
  });
  const statusForm = await prisma.form.create({
    data: { organizationId: org.id, authorId: sarah.id, title: "Weekly status" },
  });
  await prisma.formField.create({
    data: { formId: statusForm.id, label: "What shipped?", required: true, sortOrder: 0 },
  });

  console.log("Seed complete");
  console.log(`Demo user email: ${demoEmail}`);
  console.log("Demo password: (from SEED_DEMO_PASSWORD; not printed)");
  console.log(`Organization id: ${org.id}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
