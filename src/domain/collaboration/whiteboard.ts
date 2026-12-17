export const BOARD_KINDS = ["note", "shape", "frame", "task", "connector", "table", "widget"] as const;
export type BoardKind = (typeof BOARD_KINDS)[number];

export type BoardTask = {
  id: string;
  title: string;
  priority: string;
  dueDate: string | null;
  statusName: string | null;
  statusColor: string | null;
};

export type BoardObject = {
  id: string;
  kind: BoardKind;
  text: string;
  x: number;
  y: number;
  width: number;
  height: number;
  color: string;
  taskId: string | null;
  meta: Record<string, unknown>;
  task: BoardTask | null;
};

const STOP = new Set([
  "the",
  "and",
  "for",
  "with",
  "this",
  "that",
  "from",
  "into",
  "your",
  "have",
  "will",
  "task",
  "note",
  "about",
  "they",
  "them",
  "then",
  "than",
  "when",
  "what",
  "where",
  "which",
  "should",
  "could",
  "would",
]);

export function parseMeta(raw: string | null | undefined): Record<string, unknown> {
  try {
    const value = JSON.parse(raw || "{}") as unknown;
    if (!value || typeof value !== "object" || Array.isArray(value)) return {};
    return value as Record<string, unknown>;
  } catch {
    return {};
  }
}

export function containsObject(frame: BoardObject, item: BoardObject, boardWidth: number, boardHeight: number) {
  if (frame.id === item.id || item.kind === "frame" || item.kind === "connector") return false;
  const left = (frame.x / 100) * boardWidth;
  const top = (frame.y / 100) * boardHeight;
  const cx = (item.x / 100) * boardWidth + item.width / 2;
  const cy = (item.y / 100) * boardHeight + item.height / 2;
  return cx >= left && cx <= left + frame.width && cy >= top && cy <= top + frame.height;
}

export function duplicateIds(objects: BoardObject[]) {
  const groups = new Map<string, string[]>();
  for (const object of objects) {
    if (object.kind !== "note" && object.kind !== "shape") continue;
    const key = object.text.trim().toLowerCase().replace(/\s+/g, " ");
    if (key.length < 2) continue;
    const ids = groups.get(key) ?? [];
    ids.push(object.id);
    groups.set(key, ids);
  }
  const duplicates = new Set<string>();
  for (const ids of groups.values()) {
    if (ids.length > 1) ids.forEach((id) => duplicates.add(id));
  }
  return duplicates;
}

export function clusterByTopic(objects: BoardObject[]) {
  const notes = objects.filter((object) => (object.kind === "note" || object.kind === "shape") && object.text.trim());
  const tokens = notes.map((note) => ({
    id: note.id,
    words: [...new Set(note.text.toLowerCase().split(/[^a-z0-9]+/).filter((word) => word.length > 3 && !STOP.has(word)))],
  }));
  const mentions = new Map<string, string[]>();
  for (const note of tokens) {
    for (const word of note.words) {
      const ids = mentions.get(word) ?? [];
      ids.push(note.id);
      mentions.set(word, ids);
    }
  }
  const used = new Set<string>();
  const clusters: { label: string; ids: string[] }[] = [];
  const ranked = [...mentions.entries()]
    .filter(([, ids]) => new Set(ids).size > 1)
    .sort((a, b) => new Set(b[1]).size - new Set(a[1]).size);
  for (const [word, ids] of ranked) {
    const fresh = [...new Set(ids)].filter((id) => !used.has(id));
    if (fresh.length < 2) continue;
    fresh.forEach((id) => used.add(id));
    clusters.push({ label: word.charAt(0).toUpperCase() + word.slice(1), ids: fresh });
  }
  return clusters;
}

export function buildOutline(objects: BoardObject[], boardWidth: number, boardHeight: number) {
  const frames = objects.filter((object) => object.kind === "frame").sort((a, b) => a.y - b.y || a.x - b.x);
  const used = new Set<string>();
  const parts: string[] = [];
  function writeItem(object: BoardObject) {
    used.add(object.id);
    const line = object.kind === "task" ? object.task?.title || object.text : object.text;
    parts.push(`<!-- item:${object.id} -->`);
    parts.push(line.trim() || "(empty)");
  }
  for (const frame of frames) {
    parts.push(`<!-- frame:${frame.id} -->`);
    parts.push(`## ${frame.text.trim() || "Frame"}`);
    objects
      .filter((object) => containsObject(frame, object, boardWidth, boardHeight))
      .filter((object) => object.kind === "note" || object.kind === "shape" || object.kind === "task" || object.kind === "table")
      .forEach(writeItem);
    parts.push("");
  }
  const loose = objects.filter(
    (object) => !used.has(object.id) && (object.kind === "note" || object.kind === "shape" || object.kind === "task")
  );
  if (loose.length) {
    parts.push("## Outside frames");
    loose.forEach(writeItem);
  }
  return parts.join("\n").trim();
}

export function parseOutline(body: string) {
  const frames: { id: string; title: string }[] = [];
  const items: { id: string; text: string }[] = [];
  const framePattern = /<!-- frame:([a-z0-9]+) -->\s*##\s+([^\n]+)/gi;
  const itemPattern = /<!-- item:([a-z0-9]+) -->\s*([\s\S]*?)(?=\n<!-- |\n## |$)/gi;
  for (const match of body.matchAll(framePattern)) {
    frames.push({ id: match[1], title: match[2].trim() });
  }
  for (const match of body.matchAll(itemPattern)) {
    items.push({ id: match[1], text: match[2].trim() });
  }
  return { frames, items };
}

export function tableRows(meta: Record<string, unknown>) {
  const rows = meta.rows;
  if (!Array.isArray(rows) || !rows.length) {
    return [
      ["Column 1", "Column 2", "Column 3"],
      ["", "", ""],
      ["", "", ""],
    ];
  }
  return rows.map((row) => (Array.isArray(row) ? row.map((cell) => String(cell ?? "")) : ["", "", ""]));
}
