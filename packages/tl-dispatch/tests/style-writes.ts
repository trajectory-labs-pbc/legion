import ts from "typescript";

import { bare, isWrapper, literal } from "./typescript";

/** How a style write hides what it sets: as text, under a name an expression gives, or in a
 *  value that is not an object literal. */
export type Hidden = "text" | "name" | "object";

/** Takes one style write: the CSS properties its key may set, or how it hides them. */
export type StyleWrite = (node: ts.Node, text: string, sets: readonly string[] | Hidden) => void;

/**
 * The CSS property an object or assignment key sets: camelCase dashed, a dashed key as written.
 * A leading `webkit-` (or `ms-`, which sets nothing) is then read as its prefix, as Chromium does.
 */
function propertyOfKey(key: string): string {
  const dashed = key.includes("-")
    ? key
    : key.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
  return dashed.replace(/^(webkit|ms)-/, "-$1-");
}

/**
 * The property a key or name gives read without its case, as main's reader read every key: its
 * words dashed and lower-cased, so `Height`, `HEIGHT` and `MinHeight` give `height` and
 * `min-height`. A browser sets nothing for most of them; refusing them keeps the rule no weaker.
 */
function propertyOfAnyCase(key: string): string {
  return propertyOfKey(key.replace(/([a-z\d])([A-Z])/g, "$1-$2").toLowerCase());
}

/**
 * The CSS property a `setProperty` or style-map name sets, lower-cased as CSSOM does; a custom
 * property, whose case CSSOM keeps, is refused whatever its case.
 */
function propertyOfName(name: string): string {
  return name.toLowerCase();
}

/**
 * A name, of a variable or a key, whose last word is style, styles, css or sx: lower-case as the
 * whole name or after `_` (`style`, `row_css`), or capitalised or upper-case at its end
 * (`rowStyle`, `rowCSS`, `ROW_STYLE`, `ROWSTYLE`, `BOXSX`). A lower-case compound such as
 * `lifestyle` names no style.
 */
const STYLE_NAME = /(^|_)(styles?|css|sx)$|(Styles?|Css|Sx|STYLES?|CSS|SX)$/;

/** `el[name]` as `el.style` or `el['style']`, however it is wrapped; `name` is `style` or
 *  `attributeStyleMap`. */
function isStyle(node: ts.Expression | undefined, name: string): boolean {
  if (node === undefined) return false;
  const inner = bare(node);
  return ts.isPropertyAccessExpression(inner)
    ? inner.name.text === name
    : ts.isElementAccessExpression(inner) && literal(inner.argumentExpression) === name;
}

/** Whether `type` is `CSSProperties` by its own name (`React.CSSProperties` too), alone, in a
 *  union or an intersection, or inside `Partial`, `Readonly` or `Required`. */
function namesCSSProperties(type: ts.TypeNode | undefined): boolean {
  if (type === undefined) return false;
  if (ts.isParenthesizedTypeNode(type)) return namesCSSProperties(type.type);
  if (ts.isUnionTypeNode(type) || ts.isIntersectionTypeNode(type)) {
    return type.types.some(namesCSSProperties);
  }
  if (!ts.isTypeReferenceNode(type)) return false;
  const name = type.typeName;
  const own = (ts.isIdentifier(name) ? name : name.right).text;
  if (/^(Partial|Readonly|Required)$/.test(own)) return namesCSSProperties(type.typeArguments?.[0]);
  return own === "CSSProperties";
}

/** The node an expression stands in, past its wrappers, and the types those wrappers and a
 *  variable declaration there give it. */
function placeOf(node: ts.Expression): { parent: ts.Node; types: ts.TypeNode[] } {
  const types: ts.TypeNode[] = [];
  let parent = node.parent;
  while (isWrapper(parent)) {
    if ("type" in parent) types.push(parent.type);
    parent = parent.parent;
  }
  if (ts.isVariableDeclaration(parent) && parent.type !== undefined) types.push(parent.type);
  return { parent, types };
}

function isStyleObject(node: ts.ObjectLiteralExpression): boolean {
  const { parent, types } = placeOf(node);
  if (types.some(namesCSSProperties)) return true;
  if (ts.isJsxExpression(parent) && ts.isJsxAttribute(parent.parent)) {
    return parent.parent.name.getText() === "style";
  }
  if (ts.isVariableDeclaration(parent)) return STYLE_NAME.test(parent.name.getText());
  if (ts.isPropertyAssignment(parent)) {
    // A value of a record of styles, as `Record<string, CSSProperties>` holds, is a style too.
    return (
      STYLE_NAME.test(parent.name.getText()) ||
      placeOf(parent.parent).types.some(
        (type) => ts.isTypeReferenceNode(type) && namesCSSProperties(type.typeArguments?.at(-1))
      )
    );
  }
  return false;
}

/** Gives `write` each style write `node` makes, if it makes any: a style prop or object, an
 *  assignment to `el.style`, a `setProperty`, a style-map write, `setAttribute('style')` or an
 *  `Object.assign` to `el.style`. */
export function styleWrites(node: ts.Node, write: StyleWrite): void {
  const styleKey = (at: ts.Node, key: string, property: string) =>
    write(at, key, key === "cssText" ? "text" : [property, propertyOfAnyCase(key)]);

  const styleObject = (object: ts.ObjectLiteralExpression) => {
    for (const member of object.properties) {
      const name = member.name;
      if (ts.isSpreadAssignment(member)) write(member, member.getText(), "object");
      else if (name !== undefined) {
        const key = ts.isComputedPropertyName(name)
          ? literal(name.expression)
          : (literal(name) ?? name.getText());
        if (key === undefined) write(member, member.getText(), "name");
        else styleKey(member, key, propertyOfKey(key));
      }
    }
  };

  if (ts.isObjectLiteralExpression(node) && isStyleObject(node)) styleObject(node);
  if (ts.isJsxAttribute(node) && node.name.getText() === "style") {
    const value = node.initializer;
    const expression =
      value !== undefined && ts.isJsxExpression(value) ? value.expression : undefined;
    if (expression === undefined || !ts.isObjectLiteralExpression(bare(expression))) {
      write(node, node.getText(), "object");
    }
  }
  if (
    ts.isBinaryExpression(node) &&
    node.operatorToken.kind >= ts.SyntaxKind.FirstAssignment &&
    node.operatorToken.kind <= ts.SyntaxKind.LastAssignment
  ) {
    const target = bare(node.left);
    if (isStyle(target, "style")) write(node, target.getText(), "text");
    if (ts.isPropertyAccessExpression(target) && isStyle(target.expression, "style")) {
      styleKey(node, target.name.text, propertyOfKey(target.name.text));
    }
    if (ts.isElementAccessExpression(target) && isStyle(target.expression, "style")) {
      const key = literal(target.argumentExpression);
      if (key === undefined) write(node, target.getText(), "name");
      else styleKey(node, key, propertyOfKey(key));
    }
  }
  if (ts.isCallExpression(node)) {
    const callee = bare(node.expression);
    const method = ts.isPropertyAccessExpression(callee) ? callee.name.text : undefined;
    const on = ts.isPropertyAccessExpression(callee) ? callee.expression : undefined;
    const [first, ...rest] = node.arguments;
    const propertyWrite =
      (method === "setProperty" && isStyle(on, "style")) ||
      ((method === "set" || method === "append") && isStyle(on, "attributeStyleMap"));
    if (propertyWrite) {
      const name = literal(first);
      if (name === undefined) write(node, node.getText(), "name");
      else styleKey(node, name, propertyOfName(name));
    }
    const attribute =
      method === "setAttribute" ? first : method === "setAttributeNS" ? rest[0] : undefined;
    if (literal(attribute)?.toLowerCase() === "style") write(node, node.getText(), "text");
    const assignOn = on === undefined ? undefined : bare(on);
    const assign =
      method === "assign" &&
      assignOn !== undefined &&
      ts.isIdentifier(assignOn) &&
      assignOn.text === "Object";
    if (assign && isStyle(first, "style")) {
      for (const source of rest) {
        const inner = bare(source);
        if (ts.isObjectLiteralExpression(inner)) styleObject(inner);
        else write(source, source.getText(), "object");
      }
    }
  }
}
