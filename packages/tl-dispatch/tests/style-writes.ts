import ts from "typescript";

import { bare, isWrapper, literal } from "./typescript";

/** How a style write hides what it sets: as text, under a name an expression gives, or in a
 *  value that is not an object literal. */
export type Hidden = "text" | "name" | "object";

/** Takes one style write: for a key or a name, `text` is that key or name and `sets` the CSS
 *  properties it may set, none in an object only main's reading takes for a style; else `sets`
 *  says how the write hides them. */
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
 * (`rowStyle`, `rowCSS`, `ROW_STYLE`, `ROWSTYLE`, `BOXSX`). The whole name is read in any case
 * too (`sTyle`). A lower-case compound such as `lifestyle` names no style.
 */
const STYLE_NAME = /(^|_)(styles?|css|sx)$|(Styles?|Css|Sx|STYLES?|CSS|SX)$/;
const isStyleName = (name: string) => STYLE_NAME.test(name) || STYLE_NAME.test(name.toLowerCase());

/** A literal's text through its wrappers, as `('color')` and `'style' as string` give theirs. */
const text = (node: ts.Expression | undefined) =>
  node === undefined ? undefined : literal(bare(node));

/** A member access through its wrappers, `a.b` or `a['b']`: the object and the member's name,
 *  which is undefined when an expression gives it. */
function member(
  node: ts.Expression | undefined
): { on: ts.Expression; name: string | undefined } | undefined {
  const inner = node === undefined ? undefined : bare(node);
  if (inner !== undefined && ts.isPropertyAccessExpression(inner)) {
    return { on: inner.expression, name: inner.name.text };
  }
  if (inner !== undefined && ts.isElementAccessExpression(inner)) {
    return { on: inner.expression, name: text(inner.argumentExpression) };
  }
  return undefined;
}

/** `el[name]` as `el.style` or `el['style']`, however it is wrapped; `name` is `style` or
 *  `attributeStyleMap`. */
const isStyle = (node: ts.Expression | undefined, name: string) => member(node)?.name === name;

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

/** Whether main's reader took an object for a style: by a type whose text holds `CSSProperties`
 *  or by a variable's name that ends in style, styles, css or sx (`lifestyle`). */
function isMainStyleObject(node: ts.ObjectLiteralExpression): boolean {
  const { parent, types } = placeOf(node);
  return (
    types.some((type) => type.getText().includes("CSSProperties")) ||
    (ts.isVariableDeclaration(parent) &&
      /(^|[a-z_])(style|styles|css|sx)$/i.test(parent.name.getText()))
  );
}

function isStyleObject(node: ts.ObjectLiteralExpression): boolean {
  const { parent, types } = placeOf(node);
  if (types.some(namesCSSProperties)) return true;
  if (ts.isJsxExpression(parent) && ts.isJsxAttribute(parent.parent)) {
    return parent.parent.name.getText() === "style";
  }
  if (ts.isVariableDeclaration(parent)) return isStyleName(parent.name.getText());
  if (ts.isPropertyAssignment(parent)) {
    // A value of a record of styles, as `Record<string, CSSProperties>` holds, is a style too.
    return (
      isStyleName(parent.name.getText()) ||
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
  // An object or assignment key: there `cssText` sets the whole style as text. In an object only
  // main's reading takes for a style, a key is read main's way alone.
  const styleKey = (at: ts.Node, key: string, own = true) =>
    write(
      at,
      key,
      key === "cssText" ? "text" : own ? [propertyOfKey(key), propertyOfAnyCase(key)] : []
    );

  const styleObject = (object: ts.ObjectLiteralExpression, own = true) => {
    for (const member of object.properties) {
      const name = member.name;
      if (ts.isSpreadAssignment(member)) write(member, member.getText(), "object");
      else if (name !== undefined) {
        const key = ts.isComputedPropertyName(name)
          ? text(name.expression)
          : (literal(name) ?? name.getText());
        if (key === undefined) write(member, member.getText(), "name");
        else styleKey(member, key, own);
      }
    }
  };

  if (ts.isObjectLiteralExpression(node)) {
    if (isStyleObject(node)) styleObject(node);
    else if (isMainStyleObject(node)) styleObject(node, false);
  }
  if (ts.isJsxAttribute(node) && node.name.getText() === "style") {
    const value = node.initializer;
    const expression =
      value !== undefined && ts.isJsxExpression(value) ? value.expression : undefined;
    // Only a bare object literal, as main read it; a wrapped one's keys are read and refused too.
    if (expression === undefined || !ts.isObjectLiteralExpression(expression)) {
      write(node, node.getText(), "object");
    }
  }
  if (
    ts.isBinaryExpression(node) &&
    node.operatorToken.kind >= ts.SyntaxKind.FirstAssignment &&
    node.operatorToken.kind <= ts.SyntaxKind.LastAssignment
  ) {
    const target = member(node.left);
    const written = bare(node.left).getText();
    // A string with no `:` holds no declaration, as `opts.style = 'percent'` and
    // `font.style = 'italic'` do: such a `style` is no element's.
    const value = text(node.right);
    if (target?.name === "style" && (value === undefined || value.includes(":"))) {
      write(node, written, "text");
    }
    if (target !== undefined && isStyle(target.on, "style")) {
      if (target.name === undefined) write(node, written, "name");
      else styleKey(node, target.name);
    }
  }
  if (ts.isCallExpression(node)) {
    const callee = member(node.expression);
    const method = callee?.name;
    const on = callee === undefined ? undefined : bare(callee.on);
    const [first, ...rest] = node.arguments;
    const propertyWrite =
      (method === "setProperty" && isStyle(on, "style")) ||
      ((method === "set" || method === "append") && isStyle(on, "attributeStyleMap"));
    if (propertyWrite) {
      const name = text(first);
      // A name is a CSS property's, so `cssText`, which is none, sets nothing here.
      if (name === undefined) write(node, node.getText(), "name");
      else write(node, name, [propertyOfName(name), propertyOfAnyCase(name)]);
    }
    const attribute =
      method === "setAttribute" ? first : method === "setAttributeNS" ? rest[0] : undefined;
    if (text(attribute)?.toLowerCase() === "style") write(node, node.getText(), "text");
    const assign =
      method === "assign" && on !== undefined && ts.isIdentifier(on) && on.text === "Object";
    if (assign && isStyle(first, "style")) {
      for (const source of rest) {
        const inner = bare(source);
        if (ts.isObjectLiteralExpression(inner)) styleObject(inner);
        else write(source, source.getText(), "object");
      }
    }
  }
}
