import { join, sep } from "node:path";
import { type DesignViolation, designRules } from "@legion/ui/test/design-rules";
import type { SourceFile } from "@legion/ui/test/source";
import { EXEMPT } from "./design-config";
import { filesWith, importsOf, ownFiles, resolutionCache } from "./imports";
import { APP_STYLESHEET, PACKAGE_ROOT, UPSTREAM_WEB } from "./source";

const UPSTREAM_THEME = join(UPSTREAM_WEB, "theme") + sep;

export const UPSTREAM_THEME_RULE =
  "raw colour: upstream's theme roles are Tailwind palette classes; use the tokens";

/** The app's design rules: its classes compile with its own stylesheet, as the build does. */
const rules = designRules({
  stylesheet: APP_STYLESHEET,
  // Formatting is packages/ui's alone, so no file of the app owns it.
  doors: {
    network: /^src\/(data|upstream)\//,
    storage: /^src\/(stores\/|browser\/storage\.ts$)/,
    session: /^src\/(data\/session\.ts$|upstream\/)/,
    browser: /^src\/browser\//,
    keys: /^src\/commands\//,
  },
  rows: /^src\/features\/[^/]+\/row(-[^/]+)?\.tsx$/,
});

export const { compiledDeclarations } = rules;

/** Every design rule the app's files break, the exempt files aside, and each import of
 *  upstream's theme roles. */
export async function designViolations(
  files: readonly SourceFile[],
  exempt: Readonly<Record<string, string>> = EXEMPT
): Promise<DesignViolation[]> {
  const checked = files.filter((file) => exempt[file.path] === undefined);
  const disk = filesWith(ownFiles(files));
  const cache = resolutionCache();
  const upstream = checked.flatMap((file) =>
    importsOf(join(PACKAGE_ROOT, file.path), disk, cache)
      .filter((entry) => entry.file?.startsWith(UPSTREAM_THEME) === true)
      .map((entry) => ({
        file: file.path,
        line: entry.line,
        text: "import from upstream's theme",
        rule: UPSTREAM_THEME_RULE,
      }))
  );
  return [...upstream, ...(await rules.designViolations(checked))];
}
