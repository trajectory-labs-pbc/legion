/** The search keys of a document's address that open upstream's live editor: `?mode=edit`, and
 *  the keys that name what only the editor shows, a comment and an earlier version. */
export function opensEditor(search: {
  mode?: string | null;
  comment?: string | null;
  version?: string | null;
}): boolean {
  return (
    search.mode === "edit" ||
    (search.comment !== undefined && search.comment !== null) ||
    (search.version !== undefined && search.version !== null)
  );
}
