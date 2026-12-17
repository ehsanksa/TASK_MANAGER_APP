import { fail, ok, type Result } from "@/domain/shared/result";

export type ListPlacement = {
  spaceId: string | null;
  folderId: string | null;
};

/** A list hangs off one space or one folder. */
export function placeList(spaceId: string | null | undefined, folderId: string | null | undefined): Result<ListPlacement> {
  const space = spaceId || null;
  const folder = folderId || null;
  if (space && folder) {
    return fail("invalid_placement", "A list belongs to a space or a folder, not both");
  }
  if (!space && !folder) {
    return fail("invalid_placement", "A list needs a space or a folder");
  }
  return ok({ spaceId: space, folderId: folder });
}
