import ts from "typescript";
import { calleeName, isWrapper, literalText } from "./typescript";

/** One class of an element: `sure` when the element has it outside any condition (of a class
 *  expression, when only the parts `passes` names hold it), and `merge`, the number of the
 *  outermost `cn` or `twMerge` call that holds it, if any, which `keeps` in stripes.ts reads. */
export type ClassWord = { word: string; sure: boolean; merge: number | undefined };

export type ElementWords = readonly ClassWord[];

export const allSure = (words: readonly string[]): ElementWords =>
  words.map((word) => ({ word, sure: true, merge: undefined }));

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

const CLASS_CALLS = new Set(["cn", "clsx", "cva", "cx", "twMerge"]);
const MERGING_CALLS = new Set(["cn", "twMerge"]);

const callName = (node: ts.Node) =>
  (ts.isCallExpression(node) && calleeName(node.expression)) || "";

export function isClassExpression(node: ts.Node): boolean {
  if (ts.isJsxAttribute(node) || ts.isPropertyAssignment(node)) {
    return node.name.getText() === "className";
  }
  return CLASS_CALLS.has(callName(node));
}

/** A checker over `source` alone, so a name resolves in its own scope: a `.js` or `.jsx` file's
 *  too, which the program leaves out without `allowJs`. */
export function checkerOf(source: ts.SourceFile): ts.TypeChecker {
  const host = ts.createCompilerHost({});
  host.getSourceFile = (path) => (path === source.fileName ? source : undefined);
  const options = { allowJs: true, noLib: true, noResolve: true, types: [] };
  return ts.createProgram({ rootNames: [source.fileName], options, host }).getTypeChecker();
}

/** An object or an array gives the strings it holds, none of them sure: a lookup gives one of
 *  them, and an object adds a key only on its condition. A string's words are sure only for a
 *  `const`: a `let` may change. */
function constantWords(
  name: ts.Identifier,
  checker: ts.TypeChecker
): { words: string[]; sure: boolean } | undefined {
  const declarations = checker.getSymbolAtLocation(name)?.declarations ?? [];
  const words: string[] = [];
  let fixed = true;
  for (const declaration of declarations) {
    if (!ts.isVariableDeclaration(declaration)) continue;
    const value = declaration.initializer;
    const lookup =
      value !== undefined &&
      (ts.isObjectLiteralExpression(value) || ts.isArrayLiteralExpression(value));
    const found = lookup
      ? classWords(value).map(({ word }) => word)
      : literalText(value)?.split(/\s+/);
    if (found === undefined) continue;
    words.push(...found);
    fixed &&= !lookup && (ts.getCombinedNodeFlags(declaration) & ts.NodeFlags.Const) !== 0;
  }
  return words.length === 0 ? undefined : { words, sure: fixed };
}

const passes = (node: ts.Node) =>
  isClassExpression(node) ||
  ts.isJsxExpression(node) ||
  isWrapper(node) ||
  ts.isArrayLiteralExpression(node);

export function expressionWords(node: ts.Node, checker: ts.TypeChecker): ElementWords {
  const element: ClassWord[] = [];
  let calls = 0;
  const visit = (child: ts.Node, certain: boolean, outer: number | undefined) => {
    const merge = outer ?? (MERGING_CALLS.has(callName(child)) ? calls++ : undefined);
    const found =
      ts.isStringLiteralLike(child) || ts.isTemplateLiteralToken(child)
        ? { words: child.text.split(/\s+/), sure: true }
        : ts.isIdentifier(child)
          ? constantWords(child, checker)
          : undefined;
    const sure = certain && found?.sure === true;
    for (const word of found?.words ?? []) element.push({ word, sure, merge });
    const below = certain && passes(child);
    ts.forEachChild(child, (grandchild) => visit(grandchild, below, merge));
  };
  visit(node, true, undefined);
  return element;
}
