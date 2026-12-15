"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type MemberRow = {
  membershipId: string;
  name: string;
  email: string;
  role: string;
};

type InviteRow = {
  id: string;
  email: string;
  role: string;
};

export function MembersManager({
  orgId,
  canManage,
  members,
  invitations,
  roles,
}: {
  orgId: string;
  canManage: boolean;
  members: MemberRow[];
  invitations: InviteRow[];
  roles: { value: string; label: string }[];
}) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [role, setRole] = useState(roles.find((item) => item.value === "MEMBER")?.value ?? roles[0]?.value ?? "MEMBER");
  const [saving, setSaving] = useState(false);

  async function invite() {
    setSaving(true);
    const res = await fetch("/api/members", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orgId, email, role }),
    });
    setSaving(false);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      toast.error(data.error || "Could not invite");
      return;
    }
    if (data.status === "joined") toast.success("Member added");
    else toast.success("Invitation saved. They join when they register with this email.");
    setEmail("");
    router.refresh();
  }

  async function changeRole(membershipId: string, nextRole: string) {
    const res = await fetch("/api/members", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ membershipId, role: nextRole }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      toast.error(data.error || "Could not change role");
      router.refresh();
      return;
    }
    toast.success("Role updated");
    router.refresh();
  }

  return (
    <div className="space-y-4">
      {canManage ? (
        <div className="space-y-3 rounded-lg border border-border bg-card p-4">
          <div>
            <h2 className="text-sm font-semibold">Invite someone</h2>
            <p className="text-sm text-muted-foreground">
              Existing accounts join immediately. New emails join the organization when they register.
            </p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="flex-1 space-y-1.5">
              <Label htmlFor="invite-email">Email</Label>
              <Input
                id="invite-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="teammate@company.com"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="invite-role">Role</Label>
              <select
                id="invite-role"
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className="flex h-9 w-full rounded-md border border-input bg-card px-3 text-sm sm:w-48"
              >
                {roles.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <Button onClick={() => void invite()} disabled={saving || !email.trim()}>
            {saving ? "Inviting..." : "Send invite"}
          </Button>
        </div>
      ) : null}

      <div className="overflow-hidden rounded-lg border border-border bg-card">
        <table className="min-w-full text-sm">
          <thead className="bg-muted/40 text-left text-xs uppercase text-muted-foreground">
            <tr>
              <th className="px-3 py-2">Name</th>
              <th className="px-3 py-2">Email</th>
              <th className="px-3 py-2">Role</th>
            </tr>
          </thead>
          <tbody>
            {members.map((member) => (
              <tr key={member.membershipId} className="border-t border-border">
                <td className="px-3 py-2 font-medium">{member.name}</td>
                <td className="px-3 py-2 text-muted-foreground">{member.email}</td>
                <td className="px-3 py-2">
                  {canManage ? (
                    <select
                      value={member.role}
                      onChange={(e) => void changeRole(member.membershipId, e.target.value)}
                      className="h-8 rounded-md border border-input bg-card px-2 text-sm"
                      aria-label={`Role for ${member.name}`}
                    >
                      {roles.some((item) => item.value === member.role) ? null : (
                        <option value={member.role}>{member.role}</option>
                      )}
                      {roles.map((item) => (
                        <option key={item.value} value={item.value}>
                          {item.label}
                        </option>
                      ))}
                    </select>
                  ) : (
                    roles.find((item) => item.value === member.role)?.label ?? member.role
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {invitations.length ? (
        <div className="rounded-lg border border-border bg-card p-4">
          <h2 className="mb-2 text-sm font-semibold">Pending registration</h2>
          <ul className="space-y-1 text-sm text-muted-foreground">
            {invitations.map((invite) => (
              <li key={invite.id}>
                {invite.email} · {roles.find((item) => item.value === invite.role)?.label ?? invite.role}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
