import { describe, expect, test } from "vitest";
import { buildOutline, containsObject, duplicateIds, type BoardObject } from "@/domain/collaboration/whiteboard";

function object(overrides: Partial<BoardObject> & Pick<BoardObject, "id" | "kind">): BoardObject {
  return {
    text: "",
    x: 0,
    y: 0,
    width: 100,
    height: 80,
    color: "amber",
    taskId: null,
    meta: {},
    task: null,
    ...overrides,
  };
}

describe("whiteboard", () => {
  test("finds duplicate notes and frames that contain them", () => {
    const frame = object({ id: "frame", kind: "frame", text: "Launch", x: 0, y: 0, width: 400, height: 300 });
    const first = object({ id: "a", kind: "note", text: "Ship it", x: 10, y: 10 });
    const second = object({ id: "b", kind: "note", text: "  ship   it ", x: 20, y: 20 });
    const outside = object({ id: "c", kind: "note", text: "Later", x: 90, y: 90 });
    const objects = [frame, first, second, outside];

    expect([...duplicateIds(objects)].sort()).toEqual(["a", "b"]);
    expect(containsObject(frame, first, 1000, 800)).toBe(true);
    expect(containsObject(frame, outside, 1000, 800)).toBe(false);

    const outline = buildOutline(objects, 1000, 800);
    expect(outline).toContain("## Launch");
    expect(outline).toContain("Ship it");
    expect(outline).toContain("## Outside frames");
  });
});
