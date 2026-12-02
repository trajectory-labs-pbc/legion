import { describe, expect, test } from "bun:test";

import { ESCAPE, importedPath, parseCss, specificity } from "./css";

describe("css reader", () => {
  test("an escaped paren or quote in a selector does not move a boundary", () => {
    const { declarations } = parseCss(
      ".\\[\\&_svg\\:not\\(\\[class\\*\\=\\'size-\\'\\]\\)\\]\\:size-3 svg { width: 1px; }\n.b { color: red; }"
    );
    expect(declarations.map((d) => [d.context.join(" "), d.property, d.value])).toEqual([
      [".\\[\\&_svg\\:not\\(\\[class\\*\\=\\'size-\\'\\]\\)\\]\\:size-3 svg", "width", "1px"],
      [".b", "color", "red"],
    ]);
  });

  test("gives each declaration its blocks, outermost first, and its line", () => {
    const { declarations } = parseCss(
      '@import "./a.css";\n@media (prefers-reduced-motion:\n  no-preference) {\n  .a,\n  .b { COLOR: red !important; }\n}'
    );
    expect(declarations).toEqual([
      {
        property: "color",
        value: "red",
        important: true,
        context: ["@media (prefers-reduced-motion: no-preference)", ".a, .b"],
        line: 5,
      },
    ]);
  });

  test("reads an escape that names no character as U+FFFD", () => {
    const { declarations } = parseCss(":root { --\\110000 x: 1; --\\0 y: 2; --\\d800 z: 3; }");
    expect(declarations.map((d) => d.property)).toEqual(["--\ufffdx", "--\ufffdy", "--\ufffdz"]);
  });

  test("reads an escaped character in a selector as part of its name", () => {
    expect(specificity(".\\[border-width\\:0_0_0_4px\\]")).toBe(1000);
    expect(specificity(".\\[\\&_svg\\:not\\(\\[class\\]\\)\\]\\:size-3 svg")).toBe(1001);
    expect(specificity(".\\31 a:hover")).toBe(2000);
    expect(specificity(".hover\\:border-primary:hover")).toBe(2000);
  });

  test("reads no parenthesis in a quoted value, so the rest of the selector counts", () => {
    expect(specificity('.a:is([title="("])')).toBe(2000);
    expect(specificity(".a:is([title='(']) .b")).toBe(3000);
    expect(specificity('.a:is([title="("]) .b')).toBe(3000);
  });

  test("reads an argument whose parenthesis never closes to the selector's end", () => {
    expect(specificity(".a:is(.b")).toBe(2000);
    expect(specificity(".a:is(.b .c")).toBe(3000);
  });

  test("the escape pattern reads an upper-case hex escape whole", () => {
    expect("\\6C ayer".replace(new RegExp(ESCAPE, "g"), "x")).toBe("xayer");
  });

  test("reads an at-rule without a block as a statement, with its line", () => {
    const { statements } = parseCss('.a { color: red; }\n@import url("./b.css");\n@apply x;');
    expect(statements).toEqual([
      { name: "import", prelude: 'url("./b.css")', line: 2 },
      { name: "apply", prelude: "x", line: 3 },
    ]);
    expect(importedPath(statements[0]?.prelude ?? "")).toBe("./b.css");
  });
});
