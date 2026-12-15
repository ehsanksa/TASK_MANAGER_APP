import { cn } from "@/lib/utils";

const styles: Record<string, string> = {
  URGENT: "bg-destructive/15 text-destructive",
  HIGH: "bg-warning/15 text-warning",
  NORMAL: "bg-info/15 text-info",
  LOW: "bg-muted text-muted-foreground",
};

export function PriorityBadge({ priority }: { priority: string }) {
  return (
    <span className={cn("inline-flex rounded-md px-2 py-0.5 text-xs font-medium capitalize", styles[priority] ?? styles.NORMAL)}>
      {priority.toLowerCase()}
    </span>
  );
}
