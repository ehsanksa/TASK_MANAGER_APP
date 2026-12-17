import { fail, ok, type Result } from "@/domain/shared/result";

export type TaskEdge = {
  blockerId: string;
  blockedId: string;
};

/**
 * A blocker must be finished before the blocked task.
 * The new edge is illegal when it points at the same task or when the blocked task
 * can already reach the blocker.
 */
export function planTaskDependency(edges: TaskEdge[], blockerId: string, blockedId: string): Result<TaskEdge> {
  if (blockerId === blockedId) {
    return fail("self_dependency", "A task cannot depend on itself");
  }
  const next = new Map<string, string[]>();
  for (const edge of edges) {
    const children = next.get(edge.blockerId) ?? [];
    children.push(edge.blockedId);
    next.set(edge.blockerId, children);
  }
  const stack = [blockedId];
  const seen = new Set<string>();
  while (stack.length) {
    const current = stack.pop();
    if (!current || seen.has(current)) continue;
    if (current === blockerId) {
      return fail("dependency_cycle", "That dependency would create a cycle");
    }
    seen.add(current);
    for (const child of next.get(current) ?? []) stack.push(child);
  }
  return ok({ blockerId, blockedId });
}
