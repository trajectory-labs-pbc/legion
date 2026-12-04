import { readFileSync } from "node:fs";
import ts from "typescript";

/** A script parsed for reading, with parents set: `.ts` as TypeScript, `.js` and `.jsx` as JSX, any other as TSX. */
export function parseScript(path: string, text = readFileSync(path, "utf8")): ts.SourceFile {
  const kind = /\.[cm]?ts$/.test(path)
    ? ts.ScriptKind.TS
    : /\.[cm]?jsx?$/.test(path)
      ? ts.ScriptKind.JSX
      : ts.ScriptKind.TSX;
  return ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true, kind);
}

/** The text of a string literal, or of a template with no substitution. */
export function literal(node: ts.Node | undefined): string | undefined {
  return node !== undefined &&
    (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node))
    ? node.text
    : undefined;
}

type Wrapper =
  | ts.ParenthesizedExpression
  | ts.NonNullExpression
  | ts.AsExpression
  | ts.TypeAssertion
  | ts.SatisfiesExpression;

/** Parentheses, `!`, `as`, `<T>` or `satisfies`. */
export const isWrapper = (node: ts.Node): node is Wrapper =>
  ts.isParenthesizedExpression(node) ||
  ts.isNonNullExpression(node) ||
  ts.isAsExpression(node) ||
  ts.isTypeAssertionExpression(node) ||
  ts.isSatisfiesExpression(node);

/** `node` without its wrappers. */
export function bare(node: ts.Expression): ts.Expression {
  let inner = node;
  while (isWrapper(inner)) inner = inner.expression;
  return inner;
}

/** A call's name: `f` of `f()` and of `a.b.f()`. */
export function calleeName(node: ts.Expression): string | undefined {
  const inner = bare(node);
  if (ts.isIdentifier(inner)) return inner.text;
  return ts.isPropertyAccessExpression(inner) ? inner.name.text : undefined;
}

/** A literal's text through its wrappers, as `('color')` and `'style' as string` give theirs. */
export const literalText = (node: ts.Expression | undefined) =>
  node === undefined ? undefined : literal(bare(node));

/** A JSX element's opening tag, or the element itself when it closes itself. */
export function openingOf(
  node: ts.Node
): ts.JsxOpeningElement | ts.JsxSelfClosingElement | undefined {
  if (ts.isJsxElement(node)) return node.openingElement;
  return ts.isJsxSelfClosingElement(node) ? node : undefined;
}
