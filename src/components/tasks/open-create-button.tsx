"use client";

import { Plus } from "lucide-react";

export function OpenCreateButton({ label = "New task" }: { label?: string }) {
  return (
    <button
      type="button"
      onClick={() => window.dispatchEvent(new Event("tm-open-create"))}
      className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground hover:bg-primary-hover"
    >
      <Plus className="h-4 w-4" />
      {label}
    </button>
  );
}
