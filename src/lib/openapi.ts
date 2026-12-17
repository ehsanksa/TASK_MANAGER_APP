import { API_RATE_LIMIT } from "@/lib/api-scopes";

export type HttpMethod = "get" | "post" | "patch" | "delete";

export type ApiParameter = {
  name: string;
  in: "query" | "path";
  required?: boolean;
  description?: string;
  schema?: { type?: string; enum?: string[] };
  example?: string | number;
};

export type ApiOperation = {
  tags: string[];
  summary: string;
  description?: string;
  operationId: string;
  security?: Array<Record<string, string[]>>;
  parameters?: ApiParameter[];
  requestBody?: {
    required?: boolean;
    content: {
      "application/json": {
        schema?: { $ref: string };
        example?: unknown;
      };
    };
  };
  responses: Record<
    string,
    {
      description: string;
      content?: {
        "application/json"?: {
          schema?: { $ref: string };
          example?: unknown;
        };
      };
    }
  >;
};

export type OpenApiDocument = {
  openapi: "3.0.3";
  info: { title: string; version: string; description: string };
  servers: { url: string; description?: string }[];
  tags: { name: string; description: string }[];
  security: Array<Record<string, string[]>>;
  paths: Record<string, Partial<Record<HttpMethod, ApiOperation>>>;
  components: {
    securitySchemes: Record<string, { type: string; scheme?: string; bearerFormat?: string; description?: string }>;
    schemas: Record<string, unknown>;
  };
};

const task = {
  id: "task_123",
  title: "Publish the public API",
  description: "Versioned REST API with API keys.",
  priority: "NORMAL",
  statusId: "status_123",
  status: { name: "In Progress", category: "ACTIVE" },
  listId: "list_123",
  parentId: null,
  startDate: null,
  dueDate: "2026-12-20T00:00:00.000Z",
  completedAt: null,
  archived: false,
  progress: 20,
  estimateMin: 90,
  assigneeIds: ["user_123"],
  createdAt: "2026-12-15T12:00:00.000Z",
  updatedAt: "2026-12-15T12:30:00.000Z",
};

const organization = {
  id: "org_123",
  name: "Acme",
  slug: "acme",
  description: "Product workspace",
  brandColor: "#6366F1",
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-12-01T00:00:00.000Z",
};

function errorResponse(message: string, code: string) {
  return {
    description: message,
    content: {
      "application/json": {
        schema: { $ref: "#/components/schemas/Error" },
        example: { error: message, code },
      },
    },
  };
}

const authErrors = {
  "401": errorResponse("Unauthorized", "unauthorized"),
  "403": errorResponse("This key cannot perform that action", "forbidden"),
  "429": errorResponse("Rate limit exceeded", "rate_limited"),
};

const badRequest = { "400": errorResponse("Invalid input", "bad_request") };

function notFound(resource: string) {
  return { "404": errorResponse(`${resource} not found`, "not_found") };
}

function jsonResult(description: string, example: unknown, schema?: string) {
  return {
    description,
    content: {
      "application/json": {
        ...(schema ? { schema: { $ref: schema } } : {}),
        example,
      },
    },
  };
}

function jsonBody(example: unknown, schema: string) {
  return {
    required: true,
    content: {
      "application/json": {
        schema: { $ref: schema },
        example,
      },
    },
  };
}

const paging: ApiParameter[] = [
  {
    name: "limit",
    in: "query",
    description: "Page size from 1 to 100. Defaults to 50.",
    schema: { type: "integer" },
    example: 50,
  },
  {
    name: "cursor",
    in: "query",
    description: "Value of nextCursor from the previous page.",
    schema: { type: "string" },
  },
];

const pageNote = "Pages are ordered by id. Display structure with sortOrder. Pass nextCursor as cursor.";

export const openApiSpec: OpenApiDocument = {
  openapi: "3.0.3",
  info: {
    title: "Task Manager API",
    version: "1.0.0",
    description: [
      "REST API for other applications to read and update one Task Manager organization.",
      "",
      "Create a key in the app under Settings → API. Send it on every request that returns organization data:",
      "",
      "Authorization: Bearer tm_your_key",
      "",
      `Each key allows ${API_RATE_LIMIT} requests per rolling minute. Responses include X-RateLimit-Limit, X-RateLimit-Remaining, and X-RateLimit-Reset. A limited key receives 429 and Retry-After.`,
      "",
      "Collections return the resource name and nextCursor. Pass nextCursor back as the cursor query parameter. Errors always use { error, code } with a standard HTTP status.",
      "",
      "The raw secret is shown once at creation and only its hash is stored. Revoke a key from Settings → API to cut off access.",
    ].join("\n"),
  },
  servers: [{ url: "/api/v1", description: "Version 1" }],
  tags: [
    { name: "Service", description: "Identity, version, and rate-limit metadata." },
    { name: "Organization", description: "The organization bound to the API key." },
    { name: "Structure", description: "Workspaces, spaces, folders, and lists. Requires structure:read." },
    { name: "Tasks", description: "Tasks in the organization. Requires tasks:read or tasks:write." },
    { name: "Comments", description: "Comments on a task. Requires comments:read or comments:write." },
    { name: "Time", description: "Timesheet entries. Requires time:read or time:write." },
  ],
  security: [{ bearerAuth: [] }],
  paths: {
    "/": {
      get: {
        tags: ["Service"],
        operationId: "getService",
        summary: "Service metadata",
        description:
          "Returns the API version, docs URL, and rate limit. Include a bearer key to also receive the organization and the key's scopes. A missing header is allowed. An invalid key still returns 401.",
        security: [{ bearerAuth: [] }, {}],
        responses: {
          "200": jsonResult("Service metadata. Organization and scopes are present when a valid key is sent.", {
            name: "Task Manager API",
            version: "v1",
            documentation: "/docs",
            openapi: "/api/v1/openapi.json",
            rateLimit: { limit: API_RATE_LIMIT, windowSeconds: 60 },
            organization,
            scopes: ["tasks:read", "tasks:write"],
          }),
          "401": authErrors["401"],
          "429": authErrors["429"],
        },
      },
    },
    "/organization": {
      get: {
        tags: ["Organization"],
        operationId: "getOrganization",
        summary: "Get the key's organization",
        description: "Any valid key can read the organization it belongs to. No extra scope is required.",
        responses: {
          "200": jsonResult("Organization", { organization }, "#/components/schemas/OrganizationEnvelope"),
          ...authErrors,
          ...notFound("Organization"),
        },
      },
    },
    "/members": {
      get: {
        tags: ["Organization"],
        operationId: "listMembers",
        summary: "List members",
        description: "Requires members:read. Use member ids as assigneeIds and time-entry userIds.",
        parameters: paging,
        responses: {
          "200": jsonResult("Members", {
            members: [
              {
                id: "user_123",
                name: "James Doe",
                email: "james@example.com",
                image: null,
                jobTitle: "Owner",
                role: "ORG_OWNER",
              },
            ],
            nextCursor: null,
          }),
          ...badRequest,
          ...authErrors,
        },
      },
    },
    "/workspaces": {
      get: {
        tags: ["Structure"],
        operationId: "listWorkspaces",
        summary: "List workspaces",
        description: `Requires structure:read. ${pageNote}`,
        parameters: paging,
        responses: {
          "200": jsonResult("Workspaces", {
            workspaces: [
              {
                id: "ws_123",
                name: "Product",
                description: null,
                icon: "briefcase",
                color: "#6366F1",
                visibility: "ORGANIZATION",
                sortOrder: 0,
                createdAt: organization.createdAt,
                updatedAt: organization.updatedAt,
              },
            ],
            nextCursor: null,
          }),
          ...authErrors,
        },
      },
    },
    "/spaces": {
      get: {
        tags: ["Structure"],
        operationId: "listSpaces",
        summary: "List spaces",
        description: "Requires structure:read. Filter with workspaceId, or omit it to list every space.",
        parameters: [
          {
            name: "workspaceId",
            in: "query",
            description: "Only spaces in this workspace.",
            schema: { type: "string" },
          },
          ...paging,
        ],
        responses: {
          "200": jsonResult("Spaces", {
            spaces: [
              {
                id: "space_123",
                workspaceId: "ws_123",
                name: "Delivery",
                description: null,
                icon: "layers",
                color: "#6366F1",
                sortOrder: 0,
                createdAt: organization.createdAt,
                updatedAt: organization.updatedAt,
              },
            ],
            nextCursor: null,
          }),
          ...authErrors,
          ...notFound("Workspace"),
        },
      },
    },
    "/folders": {
      get: {
        tags: ["Structure"],
        operationId: "listFolders",
        summary: "List folders",
        description: "Requires structure:read. Filter with spaceId, or omit it to list every folder.",
        parameters: [
          { name: "spaceId", in: "query", description: "Only folders in this space.", schema: { type: "string" } },
          ...paging,
        ],
        responses: {
          "200": jsonResult("Folders", {
            folders: [
              {
                id: "folder_123",
                spaceId: "space_123",
                parentId: null,
                name: "Launch",
                description: null,
                sortOrder: 0,
                createdAt: organization.createdAt,
                updatedAt: organization.updatedAt,
              },
            ],
            nextCursor: null,
          }),
          ...authErrors,
          ...notFound("Space"),
        },
      },
    },
    "/lists": {
      get: {
        tags: ["Structure"],
        operationId: "listLists",
        summary: "List lists",
        description:
          "Requires structure:read. Each list includes its statuses. Filter by spaceId or folderId. A list id is required when creating a task.",
        parameters: [
          {
            name: "spaceId",
            in: "query",
            description: "Lists directly in this space and lists inside its folders.",
            schema: { type: "string" },
          },
          { name: "folderId", in: "query", description: "Only lists in this folder.", schema: { type: "string" } },
          ...paging,
        ],
        responses: {
          "200": jsonResult("Lists", {
            lists: [
              {
                id: "list_123",
                name: "Sprint",
                description: null,
                icon: "list",
                color: "#6366F1",
                spaceId: "space_123",
                folderId: null,
                sortOrder: 0,
                statuses: [{ id: "status_123", name: "In Progress", color: "#2563EB", category: "ACTIVE", sortOrder: 1 }],
                createdAt: organization.createdAt,
                updatedAt: organization.updatedAt,
              },
            ],
            nextCursor: null,
          }),
          ...badRequest,
          ...authErrors,
          "404": errorResponse("Space or folder not found", "not_found"),
        },
      },
    },
    "/lists/{listId}": {
      get: {
        tags: ["Structure"],
        operationId: "getList",
        summary: "Get a list",
        description: "Requires structure:read. Includes statuses, which are the allowed statusId values for tasks in the list.",
        parameters: [{ name: "listId", in: "path", required: true, schema: { type: "string" } }],
        responses: {
          "200": jsonResult("List", {
            list: {
              id: "list_123",
              name: "Sprint",
              description: null,
              icon: "list",
              color: "#6366F1",
              spaceId: "space_123",
              folderId: null,
              sortOrder: 0,
              statuses: [
                { id: "status_todo", name: "To Do", color: "#64748B", category: "NOT_STARTED", sortOrder: 0 },
                { id: "status_123", name: "In Progress", color: "#2563EB", category: "ACTIVE", sortOrder: 1 },
              ],
              createdAt: organization.createdAt,
              updatedAt: organization.updatedAt,
            },
          }),
          ...authErrors,
          ...notFound("List"),
        },
      },
    },
    "/tasks": {
      get: {
        tags: ["Tasks"],
        operationId: "listTasks",
        summary: "List tasks",
        description:
          "Requires tasks:read. Archived tasks are omitted. Results are newest update first. The cursor is opaque: pass nextCursor back unchanged.",
        parameters: [
          { name: "listId", in: "query", description: "Only tasks in this list.", schema: { type: "string" } },
          ...paging,
        ],
        responses: {
          "200": jsonResult("Tasks", { tasks: [task], nextCursor: null }, "#/components/schemas/TaskPage"),
          ...badRequest,
          ...authErrors,
          ...notFound("List"),
        },
      },
      post: {
        tags: ["Tasks"],
        operationId: "createTask",
        summary: "Create a task",
        description: "Requires tasks:write. listId must belong to the key's organization. Omitted statusId uses the list's first status.",
        requestBody: jsonBody(
          { listId: "list_123", title: "Publish the public API", priority: "NORMAL", assigneeIds: ["user_123"] },
          "#/components/schemas/TaskCreate"
        ),
        responses: {
          "201": jsonResult("Created task", { task }, "#/components/schemas/TaskEnvelope"),
          ...badRequest,
          ...authErrors,
          ...notFound("List"),
        },
      },
    },
    "/tasks/{taskId}": {
      get: {
        tags: ["Tasks"],
        operationId: "getTask",
        summary: "Get a task",
        description: "Requires tasks:read.",
        parameters: [{ name: "taskId", in: "path", required: true, schema: { type: "string" } }],
        responses: {
          "200": jsonResult("Task", { task }, "#/components/schemas/TaskEnvelope"),
          ...authErrors,
          ...notFound("Task"),
        },
      },
      patch: {
        tags: ["Tasks"],
        operationId: "updateTask",
        summary: "Update a task",
        description:
          "Requires tasks:write. Send only the fields to change. assigneeIds replaces the full assignee list. Moving a task to a DONE or CLOSED status sets completedAt.",
        parameters: [{ name: "taskId", in: "path", required: true, schema: { type: "string" } }],
        requestBody: jsonBody({ title: "Publish the public API", progress: 40 }, "#/components/schemas/TaskUpdate"),
        responses: {
          "200": jsonResult("Updated task", { task }, "#/components/schemas/TaskEnvelope"),
          ...badRequest,
          ...authErrors,
          ...notFound("Task"),
        },
      },
      delete: {
        tags: ["Tasks"],
        operationId: "deleteTask",
        summary: "Delete a task",
        description: "Requires tasks:write. Deletes the task. Delete subtasks first.",
        parameters: [{ name: "taskId", in: "path", required: true, schema: { type: "string" } }],
        responses: {
          "200": jsonResult("Deleted", { deleted: true }),
          ...authErrors,
          ...notFound("Task"),
          "409": errorResponse("Delete subtasks before deleting this task", "conflict"),
        },
      },
    },
    "/tasks/{taskId}/comments": {
      get: {
        tags: ["Comments"],
        operationId: "listComments",
        summary: "List comments",
        description: "Requires comments:read. Newest comments are first.",
        parameters: [{ name: "taskId", in: "path", required: true, schema: { type: "string" } }, ...paging],
        responses: {
          "200": jsonResult("Comments", {
            comments: [
              {
                id: "comment_123",
                taskId: "task_123",
                body: "Shipping this today.",
                author: { id: "user_123", name: "James Doe", email: "james@example.com" },
                createdAt: "2026-12-15T13:00:00.000Z",
                updatedAt: "2026-12-15T13:00:00.000Z",
              },
            ],
            nextCursor: null,
          }),
          ...badRequest,
          ...authErrors,
          ...notFound("Task"),
        },
      },
      post: {
        tags: ["Comments"],
        operationId: "createComment",
        summary: "Create a comment",
        description:
          "Requires comments:write. The comment author is the user who created the API key. Mention a member with @email@example.com to notify them.",
        parameters: [{ name: "taskId", in: "path", required: true, schema: { type: "string" } }],
        requestBody: jsonBody({ body: "Shipping this today." }, "#/components/schemas/CommentCreate"),
        responses: {
          "201": jsonResult("Created comment", {
            comment: {
              id: "comment_123",
              taskId: "task_123",
              body: "Shipping this today.",
              author: { id: "user_123", name: "James Doe", email: "james@example.com" },
              createdAt: "2026-12-15T13:00:00.000Z",
              updatedAt: "2026-12-15T13:00:00.000Z",
            },
          }),
          ...badRequest,
          ...authErrors,
          ...notFound("Task"),
        },
      },
    },
    "/time-entries": {
      get: {
        tags: ["Time"],
        operationId: "listTimeEntries",
        summary: "List time entries",
        description: "Requires time:read. Newest work dates are first. from and to are inclusive calendar dates.",
        parameters: [
          { name: "userId", in: "query", description: "Only entries for this member.", schema: { type: "string" } },
          { name: "taskId", in: "query", description: "Only entries for this task.", schema: { type: "string" } },
          { name: "from", in: "query", description: "Inclusive start date, YYYY-MM-DD.", schema: { type: "string" }, example: "2026-12-01" },
          { name: "to", in: "query", description: "Inclusive end date, YYYY-MM-DD.", schema: { type: "string" }, example: "2026-12-31" },
          ...paging,
        ],
        responses: {
          "200": jsonResult("Time entries", {
            timeEntries: [
              {
                id: "time_123",
                userId: "user_123",
                taskId: "task_123",
                workDate: "2026-12-15",
                minutes: 90,
                note: "API review",
                createdAt: "2026-12-15T18:00:00.000Z",
                updatedAt: "2026-12-15T18:00:00.000Z",
              },
            ],
            nextCursor: null,
          }),
          ...badRequest,
          ...authErrors,
          ...notFound("Task"),
        },
      },
      post: {
        tags: ["Time"],
        operationId: "createTimeEntry",
        summary: "Create a time entry",
        description: "Requires time:write. userId defaults to the user who created the key and must be a current member.",
        requestBody: jsonBody(
          { workDate: "2026-12-15", minutes: 90, note: "API review", taskId: "task_123" },
          "#/components/schemas/TimeEntryCreate"
        ),
        responses: {
          "201": jsonResult("Created time entry", {
            timeEntry: {
              id: "time_123",
              userId: "user_123",
              taskId: "task_123",
              workDate: "2026-12-15",
              minutes: 90,
              note: "API review",
              createdAt: "2026-12-15T18:00:00.000Z",
              updatedAt: "2026-12-15T18:00:00.000Z",
            },
          }),
          ...badRequest,
          ...authErrors,
          ...notFound("Task"),
        },
      },
    },
    "/time-entries/{entryId}": {
      get: {
        tags: ["Time"],
        operationId: "getTimeEntry",
        summary: "Get a time entry",
        description: "Requires time:read.",
        parameters: [{ name: "entryId", in: "path", required: true, schema: { type: "string" } }],
        responses: {
          "200": jsonResult("Time entry", {
            timeEntry: {
              id: "time_123",
              userId: "user_123",
              taskId: "task_123",
              workDate: "2026-12-15",
              minutes: 90,
              note: "API review",
              createdAt: "2026-12-15T18:00:00.000Z",
              updatedAt: "2026-12-15T18:00:00.000Z",
            },
          }),
          ...authErrors,
          ...notFound("Time entry"),
        },
      },
      delete: {
        tags: ["Time"],
        operationId: "deleteTimeEntry",
        summary: "Delete a time entry",
        description: "Requires time:write.",
        parameters: [{ name: "entryId", in: "path", required: true, schema: { type: "string" } }],
        responses: {
          "200": jsonResult("Deleted", { deleted: true }),
          ...authErrors,
          ...notFound("Time entry"),
        },
      },
    },
  },
  components: {
    securitySchemes: {
      bearerAuth: {
        type: "http",
        scheme: "bearer",
        bearerFormat: "API key",
        description: "API key from Settings → API. Example: Authorization: Bearer tm_prefix_secret",
      },
    },
    schemas: {
      Error: {
        type: "object",
        required: ["error", "code"],
        properties: {
          error: { type: "string" },
          code: {
            type: "string",
            enum: ["unauthorized", "forbidden", "not_found", "bad_request", "rate_limited", "conflict"],
          },
        },
      },
      OrganizationEnvelope: {
        type: "object",
        required: ["organization"],
        properties: { organization: { $ref: "#/components/schemas/Organization" } },
      },
      Organization: {
        type: "object",
        required: ["id", "name", "slug"],
        properties: {
          id: { type: "string" },
          name: { type: "string" },
          slug: { type: "string" },
          description: { type: "string", nullable: true },
          brandColor: { type: "string" },
          createdAt: { type: "string", format: "date-time" },
          updatedAt: { type: "string", format: "date-time" },
        },
      },
      TaskPage: {
        type: "object",
        required: ["tasks", "nextCursor"],
        properties: {
          tasks: { type: "array", items: { $ref: "#/components/schemas/Task" } },
          nextCursor: { type: "string", nullable: true },
        },
      },
      TaskEnvelope: {
        type: "object",
        required: ["task"],
        properties: { task: { $ref: "#/components/schemas/Task" } },
      },
      Task: {
        type: "object",
        required: ["id", "title", "listId", "priority", "assigneeIds"],
        properties: {
          id: { type: "string" },
          title: { type: "string" },
          description: { type: "string", nullable: true },
          priority: { type: "string", enum: ["URGENT", "HIGH", "NORMAL", "LOW"] },
          statusId: { type: "string", nullable: true },
          status: {
            type: "object",
            nullable: true,
            properties: {
              name: { type: "string" },
              category: { type: "string", enum: ["NOT_STARTED", "ACTIVE", "DONE", "CLOSED"] },
            },
          },
          listId: { type: "string" },
          parentId: { type: "string", nullable: true },
          startDate: { type: "string", format: "date-time", nullable: true },
          dueDate: { type: "string", format: "date-time", nullable: true },
          completedAt: { type: "string", format: "date-time", nullable: true },
          archived: { type: "boolean" },
          progress: { type: "integer", minimum: 0, maximum: 100 },
          estimateMin: { type: "integer", nullable: true },
          assigneeIds: { type: "array", items: { type: "string" } },
          createdAt: { type: "string", format: "date-time" },
          updatedAt: { type: "string", format: "date-time" },
        },
      },
      TaskCreate: {
        type: "object",
        required: ["listId", "title"],
        properties: {
          listId: { type: "string" },
          title: { type: "string", maxLength: 500 },
          description: { type: "string", nullable: true },
          priority: { type: "string", enum: ["URGENT", "HIGH", "NORMAL", "LOW"] },
          statusId: { type: "string", nullable: true },
          dueDate: { type: "string", format: "date-time", nullable: true },
          startDate: { type: "string", format: "date-time", nullable: true },
          assigneeIds: { type: "array", items: { type: "string" } },
        },
      },
      TaskUpdate: {
        type: "object",
        properties: {
          title: { type: "string", maxLength: 500 },
          description: { type: "string", nullable: true },
          priority: { type: "string", enum: ["URGENT", "HIGH", "NORMAL", "LOW"] },
          statusId: { type: "string", nullable: true },
          dueDate: { type: "string", format: "date-time", nullable: true },
          startDate: { type: "string", format: "date-time", nullable: true },
          progress: { type: "integer", minimum: 0, maximum: 100 },
          estimateMin: { type: "integer", nullable: true },
          assigneeIds: { type: "array", items: { type: "string" } },
          archived: { type: "boolean" },
        },
      },
      CommentCreate: {
        type: "object",
        required: ["body"],
        properties: { body: { type: "string", maxLength: 5000 } },
      },
      TimeEntryCreate: {
        type: "object",
        required: ["workDate", "minutes"],
        properties: {
          workDate: { type: "string", description: "YYYY-MM-DD" },
          minutes: { type: "integer", minimum: 1, maximum: 1440 },
          note: { type: "string", maxLength: 500 },
          taskId: { type: "string", nullable: true },
          userId: { type: "string" },
        },
      },
    },
  },
};
