"use client";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

const SHORTCUTS = [
  { keys: "Ctrl/Cmd + K", action: "Open search and commands" },
  { keys: "N", action: "Create a task, when you are not typing in a field" },
  { keys: "Ctrl/Cmd + Enter", action: "Create the task from the open create dialog" },
  { keys: "Esc", action: "Close the open dialog" },
];

export function ShortcutsDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Keyboard shortcuts</DialogTitle>
          <DialogDescription>These shortcuts work in the current application.</DialogDescription>
        </DialogHeader>
        <ul className="space-y-2">
          {SHORTCUTS.map((shortcut) => (
            <li key={shortcut.keys} className="flex items-start justify-between gap-4 text-sm">
              <span>{shortcut.action}</span>
              <kbd className="shrink-0 rounded border border-border bg-muted px-1.5 py-0.5 text-xs">{shortcut.keys}</kbd>
            </li>
          ))}
        </ul>
      </DialogContent>
    </Dialog>
  );
}
