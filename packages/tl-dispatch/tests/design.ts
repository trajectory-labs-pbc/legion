import { join, sep } from "node:path";
import { designRules } from "@legion/ui/test/design-rules";
import { EXEMPT } from "./design-config";
import { filesWith, importsOf, ownFiles, resolutionCache } from "./imports";
import { APP_STYLESHEET, PACKAGE_ROOT, SRC_DIR, UI_STYLESHEET, UPSTREAM_WEB } from "./source";

const UPSTREAM_THEME = join(UPSTREAM_WEB, "theme") + sep;

/** The app's design rules: its classes compile with its own stylesheet, as the build does. */
export const { compiledDeclarations, designViolations } = designRules({
  stylesheet: APP_STYLESHEET,
  theme: UI_STYLESHEET,
  own: [join(SRC_DIR, "tokens.css")],
  upstreamThemeLines: (files) => {
    const disk = filesWith(ownFiles(files));
    const cache = resolutionCache();
    return (file) =>
      importsOf(join(PACKAGE_ROOT, file.path), disk, cache)
        .filter((entry) => entry.file?.startsWith(UPSTREAM_THEME) === true)
        .map((entry) => entry.line);
  },
  exempt: EXEMPT,
  app: true,
  // Formatting is packages/ui's alone, so no file of the app owns it.
  doors: {
    network: /^src\/(data|upstream)\//,
    storage: /^src\/(stores\/|browser\/storage\.ts$)/,
    session: /^src\/(data\/session\.ts$|upstream\/)/,
    browser: /^src\/browser\//,
  },
  rows: /^src\/features\/[^/]+\/row(-[^/]+)?(?<!\.test)\.tsx$/,
});
