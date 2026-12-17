import type { StatusCategory } from "@/domain/work/status";

export const DEFAULT_LIST_STATUSES: {
  name: string;
  color: string;
  category: StatusCategory;
  sortOrder: number;
}[] = [
  { name: "To Do", color: "#64748B", category: "NOT_STARTED", sortOrder: 0 },
  { name: "In Progress", color: "#2563EB", category: "ACTIVE", sortOrder: 1 },
  { name: "Review", color: "#F59E0B", category: "ACTIVE", sortOrder: 2 },
  { name: "Completed", color: "#16A34A", category: "DONE", sortOrder: 3 },
];

export const DEFAULT_LIST_VIEWS = [
  { name: "List", type: "list", isDefault: true },
  { name: "Board", type: "board", isDefault: false },
  { name: "Table", type: "table", isDefault: false },
] as const;
