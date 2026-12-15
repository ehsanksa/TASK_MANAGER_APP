"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type Person = { id: string; name: string };

type TeamCard = {
  id: string;
  name: string;
  description: string | null;
  memberIds: string[];
};

export function TeamsPanel({
  orgId,
  canManage,
  teams,
  people,
}: {
  orgId: string;
  canManage: boolean;
  teams: TeamCard[];
  people: Person[];
}) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const names = new Map(people.map((person) => [person.id, person.name]));

  async function createTeam() {
    const res = await fetch("/api/teams", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orgId, name, description }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      toast.error(data.error || "Could not create team");
      return;
    }
    setName("");
    setDescription("");
    toast.success("Team created");
    router.refresh();
  }

  async function addMember(teamId: string, userId: string) {
    if (!userId) return;
    const res = await fetch(`/api/teams/${teamId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId }),
    });
    if (!res.ok) {
      toast.error("Could not add member");
      return;
    }
    toast.success("Added to team");
    router.refresh();
  }

  return (
    <div className="space-y-3">
      {canManage ? (
        <div className="flex flex-col gap-2 rounded-lg border border-border bg-card p-4 sm:flex-row">
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Team name" />
          <Input
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Description"
          />
          <Button onClick={() => void createTeam()} disabled={!name.trim()}>
            Create team
          </Button>
        </div>
      ) : null}
      <div className="grid gap-3 sm:grid-cols-2">
        {teams.map((team) => (
          <div key={team.id} className="rounded-lg border border-border bg-card p-4">
            <h3 className="font-semibold">{team.name}</h3>
            <p className="mt-1 text-sm text-muted-foreground">{team.description || "No description"}</p>
            <ul className="mt-3 space-y-1 text-sm">
              {team.memberIds.map((id) => (
                <li key={id}>{names.get(id) || "Member"}</li>
              ))}
              {!team.memberIds.length ? <li className="text-muted-foreground">No members yet</li> : null}
            </ul>
            {canManage ? (
              <select
                className="mt-3 h-8 w-full rounded-md border border-input bg-card px-2 text-sm"
                defaultValue=""
                onChange={(e) => {
                  void addMember(team.id, e.target.value);
                  e.target.value = "";
                }}
                aria-label={`Add member to ${team.name}`}
              >
                <option value="">Add member...</option>
                {people
                  .filter((person) => !team.memberIds.includes(person.id))
                  .map((person) => (
                    <option key={person.id} value={person.id}>
                      {person.name}
                    </option>
                  ))}
              </select>
            ) : (
              <p className="mt-3 text-xs text-muted-foreground">{team.memberIds.length} members</p>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
