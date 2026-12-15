import Link from "next/link";
import { notFound } from "next/navigation";
import { requireOrgAccess } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { can } from "@/lib/permissions";
import { MessageComposer } from "@/components/chat/message-composer";
import { ChannelArchive } from "@/components/chat/channel-archive";

function formatMessageTime(value: Date) {
  return value.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export default async function ChannelPage({
  params,
}: {
  params: Promise<{ orgId: string; channelId: string }>;
}) {
  const { orgId, channelId } = await params;
  const { role } = await requireOrgAccess(orgId);

  const channel = await prisma.channel.findFirst({
    where: { id: channelId, organizationId: orgId, archived: false },
  });
  if (!channel) notFound();

  const latest = await prisma.chatMessage.findMany({
    where: { channelId },
    orderBy: { createdAt: "desc" },
    take: 200,
    include: { author: { select: { name: true } } },
  });
  const messages = latest.reverse();

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-4 p-4 md:p-6">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <Link href={`/app/${orgId}/chat`} className="text-sm text-muted-foreground hover:underline">
            All channels
          </Link>
          <h1 className="truncate text-2xl font-semibold tracking-tight">{channel.name}</h1>
        </div>
        {can(role, "delete") ? <ChannelArchive orgId={orgId} channelId={channel.id} /> : null}
      </div>
      {messages.length ? (
        <div className="space-y-3">
          {messages.map((message) => (
            <article key={message.id} className="rounded-lg border border-border bg-card px-4 py-3">
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-sm font-medium">{message.author.name}</span>
                <time className="shrink-0 text-xs text-muted-foreground">{formatMessageTime(message.createdAt)}</time>
              </div>
              <p className="mt-1 whitespace-pre-wrap text-sm">{message.body}</p>
            </article>
          ))}
        </div>
      ) : (
        <p className="rounded-lg border border-dashed border-border px-4 py-10 text-center text-sm text-muted-foreground">
          No messages yet.
        </p>
      )}
      {can(role, "create") ? <MessageComposer orgId={orgId} channelId={channel.id} /> : null}
    </div>
  );
}
