import { beforeAll, expect, test } from "bun:test";
import type { DesignViolation } from "@legion/ui/test/design-rules";
import type { SourceFile } from "@legion/ui/test/source";
import { designViolations } from "./design-rules";

/** A control a rule refuses: its file's extension, its text and a part of the rule's message. */
export type RefusedControl = readonly [string, string, string];
/** A control no rule refuses: its file's extension and its text. */
export type AllowedControl = readonly [string, string];

/** Each control is a file of its own under `folder`; one compile checks them all, with `others`,
 *  and a test reads each control's file. Gives every violation found and those of one file. */
export function controlTests(
  folder: string,
  refused: readonly RefusedControl[],
  allowed: readonly AllowedControl[],
  others: readonly SourceFile[] = []
) {
  const pathOf = (index: number, extension: string) =>
    extension === "css"
      ? `src/shell/${folder}-control-${index}.css`
      : `src/features/${folder}/control-${index}.${extension}`;
  let found: DesignViolation[] = [];
  const rulesOf = (path: string) =>
    found.filter((violation) => violation.file === path).map((violation) => violation.rule);

  beforeAll(async () => {
    const controls = [...refused, ...allowed].map(([extension, text], index) => ({
      path: pathOf(index, extension),
      text,
    }));
    found = await designViolations([...controls, ...others]);
  });

  test.each(refused.map((control, index) => [index, ...control] as const))(
    "refuses control %d (%s): %s",
    (index, extension, _text, rule) => {
      expect(rulesOf(pathOf(index, extension)).join("\n")).toContain(rule);
    }
  );

  test.each(allowed.map((control, index) => [refused.length + index, ...control] as const))(
    "allows control %d (%s): %s",
    (index, extension) => {
      expect(rulesOf(pathOf(index, extension))).toEqual([]);
    }
  );

  return { found: () => found, rulesOf };
}
