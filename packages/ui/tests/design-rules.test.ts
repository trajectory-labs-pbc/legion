import { beforeAll, describe, expect, test } from "bun:test";
import { join } from "node:path";
import ts from "typescript";
import { type DesignViolation, designRules, RULES } from "../src/test/design-rules";
import { filesUnder, type SourceFile, TEST } from "../src/test/source";
import { parseScript } from "../src/test/typescript";

const ROOT = join(import.meta.dir, "..");
const ROWS = /^src\/blocks\/(list-row|group-header)\/[^/]+\.tsx$/;
const { designViolations } = designRules({
  stylesheet: join(ROOT, "src/styles/globals.css"),
  // A part may handle its keys; a block takes them from the app's commands.
  doors: { format: /^src\/lib\/format\.ts$/, keys: /^src\/(?!blocks\/)/ },
  rows: ROWS,
  slotEdges: true,
});

/** The package's scripts and stylesheets: tests, test helpers and cn's generated tables left out.
 *  The tables hold class names as data, as Tailwind is told too. */
const SOURCES = filesUnder(ROOT, "src").filter(
  (file) =>
    !TEST.test(file.path) &&
    !file.path.startsWith("src/test/") &&
    file.path !== "src/lib/cn-tables.ts"
);

/** The rules that hold in this package as in the app. Of the others, the type, the height and
 *  the spacing rules read the app's recipes, and the parts draw the native controls. */
const BOTH_PACKAGES: readonly string[] = [
  RULES.focus,
  RULES.stripe,
  RULES.edge,
  RULES.rowHeight,
  RULES.effect,
  RULES.network,
  RULES.storage,
  RULES.unload,
  RULES.dialog,
  RULES.session,
  RULES.globalAlias,
  RULES.clipboard,
  RULES.format,
  RULES.keys,
  RULES.heading,
  RULES.textLeaf,
  RULES.breakAll,
];

/** A file at a place of this package, and the rules of both packages it breaks. */
const PLACED: readonly [string, string, readonly string[]][] = [
  ["src/lib/format.ts", "new Intl.NumberFormat();\nat.toLocaleString();", []],
  [
    "src/components/when/when.tsx",
    [
      "at.toDateString();",
      'localStorage.getItem("k");',
      'confirm("k");',
      'fetch("x");',
      "onbeforeunload = f;",
      'get("whoami");',
      "const w = window;",
      "<h2>x</h2>;",
    ].join("\n"),
    [
      RULES.heading,
      RULES.format,
      RULES.storage,
      RULES.dialog,
      RULES.network,
      RULES.unload,
      RULES.session,
      RULES.globalAlias,
    ],
  ],
  ["src/blocks/list-row/list-row.tsx", '<div className="h-14" />;', [RULES.rowHeight]],
  ["src/ui/stripe.tsx", '<p className="border-l border-l-primary" />;', [RULES.stripe]],
  ["src/ui/quote.tsx", '<p className="border-l-4 border-border" />;', [RULES.edge]],
  ["src/ui/button.tsx", '<b className="text-sm focus-visible:ring-primary" />;', [RULES.focus]],
  ["src/ui/toggle.tsx", '<b className="focus-visible:ring-ring/50" />;', [RULES.focus]],
  ["src/ui/field.tsx", '<b className="focus:border-primary" />;', [RULES.focus]],
  [
    "src/ui/menu.tsx",
    '<b className="data-highlighted:inset-ring-muted-foreground" />;\n<i className="focus-visible:inset-ring-muted-foreground" />;\n<u className="inset-ring-muted-foreground" />;',
    [RULES.focus, RULES.focus],
  ],
  [
    "src/ui/item.tsx",
    '<b className="not-data-highlighted:inset-ring-primary" />;\n<i className="group-data-active:inset-ring-primary" />;',
    [RULES.focus, RULES.focus],
  ],
  ["src/components/toast/toast.tsx", "<b onKeyDown={close} />;", []],
  [
    "src/blocks/list-row/keys.tsx",
    '<b onKeyDown={close} />;\n<i onKeyDownCapture={close} />;\non("keydown", close);',
    [RULES.keys, RULES.keys, RULES.keys],
  ],
];

/** A prop named for the app's domain: an issue, an ask or an agent. */
const DOMAIN = new Set(["issue", "issues", "ask", "asks", "agent", "agents"]);
const domainProps = (file: SourceFile) => {
  const names: string[] = [];
  if (!/issue|ask|agent/i.test(file.text)) return names;
  const visit = (node: ts.Node) => {
    if (ts.isPropertySignature(node)) {
      const name = node.name.getText();
      const words = name.split(/(?=[A-Z])/).map((word) => word.toLowerCase());
      if (words.some((word) => DOMAIN.has(word))) names.push(`${file.path}: ${name}`);
    }
    ts.forEachChild(node, visit);
  };
  visit(parseScript(file.path, file.text));
  return names;
};

/** The files that draw the "Needs you" mark's words, or its warning colour outside the mark. */
const marks = (files: readonly SourceFile[]) =>
  files
    .filter(
      ({ path, text }) =>
        /needs you/i.test(text) ||
        (path.startsWith("src/components/") &&
          !path.startsWith("src/components/attention-mark/") &&
          /\bwarning\b/.test(text))
    )
    .map((file) => file.path);

describe("design rules", () => {
  test("the package's files keep the rules that hold in both packages", async () => {
    const files = SOURCES;
    // A row block that moves leaves the rule's reach, so the rule must still find both.
    expect(files.filter((file) => ROWS.test(file.path)).length).toBe(2);
    const found = await designViolations(files);
    expect(found.filter((violation) => BOTH_PACKAGES.includes(violation.rule))).toEqual([]);
  }, 60_000);

  let found: DesignViolation[] = [];
  beforeAll(async () => {
    found = await designViolations(PLACED.map(([path, text]) => ({ path, text })));
  }, 60_000);

  test.each(PLACED)("%s: %s", (path, _text, rules) => {
    const broken = found.filter(
      (violation) => violation.file === path && BOTH_PACKAGES.includes(violation.rule)
    );
    expect(broken.map((violation) => violation.rule)).toEqual([...rules]);
  });

  test("no prop is named for the app's domain", () => {
    const scripts = SOURCES.filter((file) => /\.tsx?$/.test(file.path));
    expect(scripts.flatMap(domainProps)).toEqual([]);
    const control =
      "interface P { issueKey: string; askId: string; agentName: string; task: string; mask: boolean }";
    expect(domainProps({ path: "src/ui/p.tsx", text: control })).toEqual([
      "src/ui/p.tsx: issueKey",
      "src/ui/p.tsx: askId",
      "src/ui/p.tsx: agentName",
    ]);
  });

  test("only the attention mark draws the warning colour, and no part says needs you", () => {
    expect(marks(SOURCES)).toEqual([]);
    expect(
      marks([
        { path: "src/components/count/count.tsx", text: 'tone="warning"' },
        { path: "src/ui/label.tsx", text: '"Needs you"' },
        { path: "src/components/attention-mark/attention-mark.tsx", text: 'tone="warning"' },
        { path: "src/ui/badge.tsx", text: 'variant="warning"' },
      ])
    ).toEqual(["src/components/count/count.tsx", "src/ui/label.tsx"]);
  });
});
