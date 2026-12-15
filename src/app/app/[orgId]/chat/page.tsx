import Link from "next/link";
import { Hash } from "lucide-react";
import { requireOrgAccess } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { can } from "@/lib/permissions";
import { formatDate } from "@/lib/utils";
import { ChannelCreate } from "./channel-create";

export default async function ChatPage({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params;
  const { role } = await requireOrgAccess(orgId);

  const channels = await prisma.channel.findMany({
    where: { organizationId: orgId, archived: false },
    orderBy: { updatedAt: "desc" },
    include: {
      messages: {
        orderBy: { createdAt: "desc" },
        take: 1,
        select: { body: true, createdAt: true },
      },
    },
  });

  return (
    <div className="mx-auto max-w-3xl space-y-6 p-4 md:p-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Chat</h1>
        <p className="text-sm text-muted-foreground">Channels for this organization.</p>
      </div>
      {can(role, "create") ? <ChannelCreate orgId={orgId} /> : null}
      {channels.length ? (
        <div className="space-y-2">
          {channels.map((channel) => {
            const latest = channel.messages[0];
            const preview = latest ? (latest.body.length > 80 ? `${latest.body.slice(0, 80)}…` : latest.body) : "No messages yet";
            return (
              <Link
                key={channel.id}
                href={`/app/${orgId}/chat/${channel.id}`}
                className="flex items-center justify-between gap-3 rounded-lg border border-border bg-card px-4 py-3 hover:border-primary/40"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <Hash className="h-4 w-4 shrink-0 text-muted-foreground" />
                  <div className="min-w-0">
                    <div className="truncate font-medium">{channel.name}</div>
                    <div className="truncate text-xs text-muted-foreground">{preview}</div>
                  </div>
                </div>
                {latest ? (
                  <span className="shrink-0 text-xs text-muted-foreground">{formatDate(latest.createdAt)}</span>
                ) : null}
              </Link>
            );
          })}
        </div>
      ) : (
        <p className="rounded-lg border border-dashed border-border px-4 py-10 text-center text-sm text-muted-foreground">
          No channels yet.
        </p>
      )}
    </div>
  );
}
