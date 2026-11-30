import { describe, expect, test } from "bun:test";

import { sourceFiles } from "./source";

// The seam's upstream views that hold a document editor: a project document's page, the issue
// page (its spec and its other documents), an agent's document, the Inbox drawer (its documents
// and threads) and a priority's description.
const EDITOR_VIEWS = [
  "@/upstream/views/document",
  "@/upstream/views/issue",
  "@/upstream/views/agents/artifact",
  "@/upstream/widgets/inbox-drawer",
  "@/upstream/widgets/priority-description",
];

/** Each module a file imports, statically or by `import()`. */
function importsOf(text: string): string[] {
  return [...text.matchAll(/(?:from\s+|import\()\s*"([^"]+)"/g)].flatMap((match) =>
    match[1] === undefined ? [] : [match[1]]
  );
}

describe("the document editors", () => {
  test("each fork file that mounts a view holding a document editor draws it inside ReadingEditorProvider", () => {
    const mounts = sourceFiles().filter(
      (file) =>
        !file.path.startsWith("src/upstream/") &&
        importsOf(file.text).some((module) => EDITOR_VIEWS.includes(module))
    );
    expect(mounts.map((file) => file.path)).not.toEqual([]);
    const bare = mounts
      .filter(
        (file) =>
          !importsOf(file.text).includes("@/upstream/widgets/reading-editor") ||
          !file.text.includes("<ReadingEditorProvider")
      )
      .map((file) => file.path);
    expect(bare).toEqual([]);
  });
});
