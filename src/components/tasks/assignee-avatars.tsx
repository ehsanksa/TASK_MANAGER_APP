import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { initials } from "@/lib/utils";

export function AssigneeAvatars({
  assignees,
}: {
  assignees: { user: { id: string; name: string; image?: string | null } }[];
}) {
  if (!assignees.length) {
    return <span className="text-xs text-muted-foreground">Unassigned</span>;
  }
  return (
    <div className="flex -space-x-1.5">
      {assignees.slice(0, 3).map((a) => (
        <Avatar key={a.user.id} className="h-6 w-6 border border-card">
          <AvatarImage src={a.user.image ?? undefined} />
          <AvatarFallback className="text-[10px]">{initials(a.user.name)}</AvatarFallback>
        </Avatar>
      ))}
      {assignees.length > 3 ? (
        <span className="flex h-6 w-6 items-center justify-center rounded-full border border-card bg-muted text-[10px]">
          +{assignees.length - 3}
        </span>
      ) : null}
    </div>
  );
}
