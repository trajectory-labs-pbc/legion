// What a class expression gives an element: its class words, and of them, those it adds for sure.

import ts from "typescript";
import { literal } from "./typescript";

/** The classes of one element, and of them, `sure`, those it has outside any condition: of a
 *  class expression, those that only the parts `passes` names hold. With `merges`, a `cn` or
 *  `twMerge` call joins them, which drops a class that a later class of its group overrides. */
export type ElementWords = {
  words: readonly string[];
  sure: readonly string[];
  merges?: boolean;
};

/** The words of an element that has each of them for sure, as a plain class list does. */
export const allSure = (words: readonly string[]): ElementWords => ({ words, sure: words });

/** The words of every string literal under `node`, with the node that holds each. */
export function classWords(node: ts.Node): { word: string; at: ts.Node }[] {
  const words: { word: string; at: ts.Node }[] = [];
  const visit = (child: ts.Node) => {
    if (ts.isStringLiteralLike(child) || ts.isTemplateLiteralToken(child)) {
      for (const word of child.text.split(/\s+/)) if (word !== "") words.push({ word, at: child });
    }
    ts.forEachChild(child, visit);
  };
  visit(node);
  return words;
}

/** The calls that join class lists: their arguments are the classes of one element. */
const CLASS_CALLS = new Set(["cn", "clsx", "cva", "cx", "twMerge"]);
/** Of them, those that merge the classes with tailwind-merge. */
const MERGING_CALLS = new Set(["cn", "twMerge"]);

/** A `className` attribute or a class call: the classes of one element. */
export function isClassExpression(node: ts.Node): boolean {
  if (ts.isJsxAttribute(node) || ts.isPropertyAssignment(node)) {
    return node.name.getText() === "className";
  }
  return (
    ts.isCallExpression(node) &&
    ts.isIdentifier(node.expression) &&
    CLASS_CALLS.has(node.expression.text)
  );
}

/** A checker over `source` alone, so a name resolves in its own scope: a `.js` or `.jsx` file's
 *  too, which the program leaves out without `allowJs`. */
export function checkerOf(source: ts.SourceFile): ts.TypeChecker {
  const host = ts.createCompilerHost({});
  host.getSourceFile = (path) => (path === source.fileName ? source : undefined);
  const options = { allowJs: true, noLib: true, noResolve: true, types: [] };
  return ts.createProgram({ rootNames: [source.fileName], options, host }).getTypeChecker();
}

/** What a name adds: the strings of the variable it resolves to, as `const ACCENT =
 *  "border-primary"` gives one. An object or an array gives the strings it holds, as
 *  `const TONE = { danger: "border-danger" }` does, none of them sure: a lookup gives one of them,
 *  and an object adds a key only on its condition.
 *  A string's words are sure only for a `const`: a `let` may change. */
function constantWords(name: ts.Identifier, checker: ts.TypeChecker): ElementWords | undefined {
  const declarations = checker.getSymbolAtLocation(name)?.declarations ?? [];
  const words: string[] = [];
  let fixed = true;
  for (const declaration of declarations) {
    if (!ts.isVariableDeclaration(declaration)) continue;
    const value = declaration.initializer;
    const lookup =
      value !== undefined &&
      (ts.isObjectLiteralExpression(value) || ts.isArrayLiteralExpression(value));
    const found = lookup ? classWords(value).map(({ word }) => word) : literal(value)?.split(/\s+/);
    if (found === undefined) continue;
    words.push(...found);
    fixed &&= !lookup && (ts.getCombinedNodeFlags(declaration) & ts.NodeFlags.Const) !== 0;
  }
  return words.length === 0 ? undefined : { words, sure: fixed ? words : [] };
}

/** Whether a part of a class expression adds all that it holds: the expression itself, its `{}`,
 *  parentheses, `as`, `satisfies`, `!` and an array. Any other part is a condition: a branch, an
 *  object, a lookup, another call, a function, a template with a substitution or a `+`. */
const passes = (node: ts.Node) =>
  isClassExpression(node) ||
  ts.isJsxExpression(node) ||
  ts.isParenthesizedExpression(node) ||
  ts.isAsExpression(node) ||
  ts.isSatisfiesExpression(node) ||
  ts.isNonNullExpression(node) ||
  ts.isArrayLiteralExpression(node);

/** The words of a class expression: its literals, and the variables that it names; of them,
 *  `sure`, those it adds outside any condition; and whether a merging call holds any of them. */
export function expressionWords(node: ts.Node, checker: ts.TypeChecker): ElementWords {
  const words: string[] = [];
  const sure: string[] = [];
  let merges = false;
  const visit = (child: ts.Node, certain: boolean) => {
    if (
      ts.isCallExpression(child) &&
      ts.isIdentifier(child.expression) &&
      MERGING_CALLS.has(child.expression.text)
    ) {
      merges = true;
    }
    const found =
      ts.isStringLiteralLike(child) || ts.isTemplateLiteralToken(child)
        ? allSure(child.text.split(/\s+/))
        : ts.isIdentifier(child)
          ? constantWords(child, checker)
          : undefined;
    if (found !== undefined) {
      words.push(...found.words);
      if (certain) sure.push(...found.sure);
    }
    const below = certain && passes(child);
    ts.forEachChild(child, (grandchild) => visit(grandchild, below));
  };
  visit(node, true);
  return { words, sure, merges };
}
