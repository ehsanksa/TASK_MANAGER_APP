"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarDays, CheckSquare, ClipboardList, FileText, FolderKanban, GanttChart, LayoutDashboard, MessageSquare, PenTool, Target, User } from "lucide-react";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";

type SearchResult = {
  tasks: { id: string; title: string; listName: string }[];
  people: { id: string; name: string; email: string }[];
  lists: { id: string; name: string }[];
  documents: { id: string; title: string }[];
  channels: { id: string; name: string }[];
  goals: { id: string; title: string }[];
  whiteboards: { id: string; title: string }[];
  forms: { id: string; title: string }[];
};

export function CommandPalette({
  orgId,
  open,
  onOpenChange,
}: {
  orgId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult>({
    tasks: [],
    people: [],
    lists: [],
    documents: [],
    channels: [],
    goals: [],
    whiteboards: [],
    forms: [],
  });

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        onOpenChange(!open);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onOpenChange]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    const handle = setTimeout(async () => {
      const res = await fetch(`/api/search?orgId=${orgId}&q=${encodeURIComponent(query)}`);
      if (!res.ok || cancelled) return;
      const data = (await res.json()) as SearchResult;
      if (cancelled) return;
      setResults({
        ...data,
        documents: data.documents ?? [],
        channels: data.channels ?? [],
        goals: data.goals ?? [],
        whiteboards: data.whiteboards ?? [],
        forms: data.forms ?? [],
      });
    }, 180);
    return () => {
      cancelled = true;
      clearTimeout(handle);
    };
  }, [query, orgId, open]);

  function go(path: string) {
    onOpenChange(false);
    router.push(path);
  }

  return (
    <CommandDialog open={open} onOpenChange={onOpenChange}>
      <CommandInput placeholder="Search tasks, people, documents..." value={query} onValueChange={setQuery} />
      <CommandList>
        <CommandEmpty>No results found.</CommandEmpty>
        <CommandGroup heading="Commands">
          <CommandItem onSelect={() => go(`/app/${orgId}/home`)}>
            <FolderKanban className="h-4 w-4" /> Go to Home
          </CommandItem>
          <CommandItem onSelect={() => go(`/app/${orgId}/my-tasks`)}>
            <CheckSquare className="h-4 w-4" /> Go to My Tasks
          </CommandItem>
          <CommandItem onSelect={() => go(`/app/${orgId}/calendar`)}>
            <CalendarDays className="h-4 w-4" /> Go to Calendar
          </CommandItem>
          <CommandItem onSelect={() => go(`/app/${orgId}/dashboards`)}>
            <LayoutDashboard className="h-4 w-4" /> Go to Dashboards
          </CommandItem>
          <CommandItem onSelect={() => go(`/app/${orgId}/timeline`)}>
            <GanttChart className="h-4 w-4" /> Go to Timeline
          </CommandItem>
          <CommandItem onSelect={() => go(`/app/${orgId}/documents`)}>
            <FileText className="h-4 w-4" /> Go to Documents
          </CommandItem>
          <CommandItem onSelect={() => go(`/app/${orgId}/chat`)}>
            <MessageSquare className="h-4 w-4" /> Go to Chat
          </CommandItem>
          <CommandItem onSelect={() => go(`/app/${orgId}/timesheets`)}>
            <ClipboardList className="h-4 w-4" /> Go to Timesheets
          </CommandItem>
          <CommandItem onSelect={() => go(`/app/${orgId}/goals`)}>
            <Target className="h-4 w-4" /> Go to Goals
          </CommandItem>
          <CommandItem onSelect={() => go(`/app/${orgId}/whiteboards`)}>
            <PenTool className="h-4 w-4" /> Go to Whiteboards
          </CommandItem>
          <CommandItem onSelect={() => go(`/app/${orgId}/forms`)}>
            <ClipboardList className="h-4 w-4" /> Go to Forms
          </CommandItem>
          <CommandItem onSelect={() => go(`/app/${orgId}/inbox`)}>
            <FileText className="h-4 w-4" /> Go to Inbox
          </CommandItem>
          <CommandItem onSelect={() => go(`/app/${orgId}/settings/profile`)}>
            <User className="h-4 w-4" /> Open settings
          </CommandItem>
          <CommandItem onSelect={() => go(`/app/${orgId}/archive`)}>
            <FolderKanban className="h-4 w-4" /> Open archive
          </CommandItem>
        </CommandGroup>
        {results.tasks.length ? (
          <CommandGroup heading="Tasks">
            {results.tasks.map((task) => (
              <CommandItem key={task.id} onSelect={() => go(`/app/${orgId}/tasks/${task.id}`)}>
                <CheckSquare className="h-4 w-4" />
                <div className="flex flex-col">
                  <span>{task.title}</span>
                  <span className="text-xs text-muted-foreground">{task.listName}</span>
                </div>
              </CommandItem>
            ))}
          </CommandGroup>
        ) : null}
        {results.lists.length ? (
          <CommandGroup heading="Lists">
            {results.lists.map((list) => (
              <CommandItem key={list.id} onSelect={() => go(`/app/${orgId}/lists/${list.id}`)}>
                <FolderKanban className="h-4 w-4" /> {list.name}
              </CommandItem>
            ))}
          </CommandGroup>
        ) : null}
        {results.documents.length ? (
          <CommandGroup heading="Documents">
            {results.documents.map((document) => (
              <CommandItem key={document.id} onSelect={() => go(`/app/${orgId}/documents/${document.id}`)}>
                <FileText className="h-4 w-4" /> {document.title}
              </CommandItem>
            ))}
          </CommandGroup>
        ) : null}
        {results.channels.length ? (
          <CommandGroup heading="Channels">
            {results.channels.map((channel) => (
              <CommandItem key={channel.id} onSelect={() => go(`/app/${orgId}/chat/${channel.id}`)}>
                <MessageSquare className="h-4 w-4" /> {channel.name}
              </CommandItem>
            ))}
          </CommandGroup>
        ) : null}
        {results.goals.length ? (
          <CommandGroup heading="Goals">
            {results.goals.map((goal) => (
              <CommandItem key={goal.id} onSelect={() => go(`/app/${orgId}/goals/${goal.id}`)}>
                <Target className="h-4 w-4" /> {goal.title}
              </CommandItem>
            ))}
          </CommandGroup>
        ) : null}
        {results.whiteboards.length ? (
          <CommandGroup heading="Whiteboards">
            {results.whiteboards.map((board) => (
              <CommandItem key={board.id} onSelect={() => go(`/app/${orgId}/whiteboards/${board.id}`)}>
                <PenTool className="h-4 w-4" /> {board.title}
              </CommandItem>
            ))}
          </CommandGroup>
        ) : null}
        {results.forms.length ? (
          <CommandGroup heading="Forms">
            {results.forms.map((form) => (
              <CommandItem key={form.id} onSelect={() => go(`/app/${orgId}/forms/${form.id}`)}>
                <ClipboardList className="h-4 w-4" /> {form.title}
              </CommandItem>
            ))}
          </CommandGroup>
        ) : null}
        {results.people.length ? (
          <CommandGroup heading="People">
            {results.people.map((person) => (
              <CommandItem key={person.id} onSelect={() => go(`/app/${orgId}/people`)}>
                <User className="h-4 w-4" />
                <div className="flex flex-col">
                  <span>{person.name}</span>
                  <span className="text-xs text-muted-foreground">{person.email}</span>
                </div>
              </CommandItem>
            ))}
          </CommandGroup>
        ) : null}
      </CommandList>
    </CommandDialog>
  );
}
