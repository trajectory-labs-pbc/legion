import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative, sep } from "node:path";
import { calleeName, literal, parseScript } from "@legion/ui/test/typescript";
import ts from "typescript";
import { constantOf, namedImports } from "./map/source";
import { PACKAGE_ROOT, UPSTREAM_WEB } from "./source";

/** A key binding written in source: an object literal with `keys` beside a `label` or a `run`,
 *  less a row that describes one (`enabled`, as upstream's `?` lists a key no keymap binds). */
export interface KeyRegistration {
  file: string;
  line: number;
  /** The engine scope of the `useKeymap` or `register` call it is passed to, written in it or
   *  handed to it by the name of the table that holds it, or of the table keymap it sits in, when
   *  that is a literal. A binding registered in several scopes is one registration in each. */
  scope: string | undefined;
  /** The binding's `id`, when it is a literal. */
  id: string | undefined;
  /** The label as written: a template's expressions read `{name}`, other expressions their source. */
  label: string | undefined;
  keys: string;
  /** `inEditable` and `palette`, when written: the scan refuses any value but `true` or `false`. */
  inEditable?: boolean | undefined;
  palette?: boolean | undefined;
  /** The binding's `effect`, when it is a literal. */
  effect?: string | undefined;
}

function property(node: ts.ObjectLiteralExpression, name: string): ts.Expression | undefined {
  for (const member of node.properties) {
    if (ts.isPropertyAssignment(member) && member.name.getText() === name)
      return member.initializer;
    if (ts.isShorthandPropertyAssignment(member) && member.name.text === name) return member.name;
  }
  return undefined;
}

/** A flag written as `true` or `false`; one written as anything else stops the scan. */
function literalBoolean(node: ts.Expression | undefined, where: string): boolean | undefined {
  if (node === undefined) return undefined;
  if (node.kind === ts.SyntaxKind.TrueKeyword) return true;
  if (node.kind === ts.SyntaxKind.FalseKeyword) return false;
  throw new Error(`${where} sets a flag to ${node.getText()}, which no scan reads`);
}

function hasMember(node: ts.ObjectLiteralExpression, name: string): boolean {
  return node.properties.some((member) => member.name?.getText() === name);
}

/** The label's words as written; a template's expressions read `{expression}`. */
function labelText(node: ts.Expression | undefined): string | undefined {
  if (node === undefined) return undefined;
  const text = literal(node);
  if (text !== undefined) return text;
  if (ts.isTemplateExpression(node)) {
    return (
      node.head.text +
      node.templateSpans
        .map((span) => `{${span.expression.getText()}}${span.literal.text}`)
        .join("")
    );
  }
  return node.getText();
}

/** The string literal a name is declared with in its file, such as a parameter's default. */
function declaredLiteral(name: ts.Identifier): string | undefined {
  let found: string | undefined;
  const visit = (node: ts.Node) => {
    if (found !== undefined) return;
    if (
      (ts.isBindingElement(node) || ts.isParameter(node) || ts.isVariableDeclaration(node)) &&
      ts.isIdentifier(node.name) &&
      node.name.text === name.text &&
      node.initializer !== undefined
    ) {
      found = literal(node.initializer);
    }
    ts.forEachChild(node, visit);
  };
  visit(name.getSourceFile());
  return found;
}

/** The `scope` a table keymap names beside its bindings, which upstream's table core registers in. */
function tableScope(node: ts.Node): string | undefined {
  const keymap = ts.isPropertyAssignment(node.parent) ? node.parent.parent : undefined;
  if (keymap === undefined || !ts.isObjectLiteralExpression(keymap)) return undefined;
  const scope = property(keymap, "scope");
  return literal(scope);
}

function registers(node: ts.Node): node is ts.CallExpression {
  if (!ts.isCallExpression(node)) return false;
  const name = calleeName(node.expression);
  return name === "useKeymap" || name === "register";
}

/**
 * The scopes a registering call's scope argument names: a literal, `DIALOG_SCOPE`, a name
 * declared with a literal, such as the inbox's `keymapScope = "inbox"`, or a choice between them.
 */
function argumentScopes(scope: ts.Expression | undefined): string[] {
  if (scope === undefined) return [];
  if (ts.isConditionalExpression(scope)) {
    return [...argumentScopes(scope.whenTrue), ...argumentScopes(scope.whenFalse)];
  }
  if (ts.isIdentifier(scope) && scope.text === "DIALOG_SCOPE") return ["dialog"];
  const text = ts.isIdentifier(scope) ? declaredLiteral(scope) : literal(scope);
  return text === undefined ? [] : [text];
}

/** The name of the table a binding is kept in until a registering call takes it, as
 *  `const keys = [...]` or `keys.push(...)` name it, within the function that builds it. */
function tableName(node: ts.Node): string | undefined {
  for (let at = node.parent; at !== undefined && !ts.isFunctionLike(at); at = at.parent) {
    if (ts.isVariableDeclaration(at)) return ts.isIdentifier(at.name) ? at.name.text : undefined;
    if (
      ts.isCallExpression(at) &&
      ts.isPropertyAccessExpression(at.expression) &&
      at.expression.name.text === "push" &&
      ts.isIdentifier(at.expression.expression)
    ) {
      return at.expression.expression.text;
    }
  }
  return undefined;
}

/** Whether `node` reads the value `name` names; a property named so reads none. */
function mentions(node: ts.Node, name: string): boolean {
  if (ts.isIdentifier(node)) return node.text === name;
  if (ts.isPropertyAssignment(node)) return mentions(node.initializer, name);
  if (ts.isPropertyAccessExpression(node)) return mentions(node.expression, name);
  return ts.forEachChild(node, (child) => mentions(child, name) || undefined) === true;
}

/** The scopes of each registering call of the file whose bindings name the table `name`, itself or
 *  in a table that spreads it. */
function namedTableScopes(source: ts.SourceFile, name: string): string[] {
  const scopes: string[] = [];
  const visit = (node: ts.Node) => {
    if (registers(node) && node.arguments.slice(1).some((binding) => mentions(binding, name))) {
      scopes.push(...argumentScopes(node.arguments[0]));
    }
    if (ts.isSpreadElement(node) && mentions(node.expression, name)) {
      const holder = tableName(node);
      if (holder !== undefined && holder !== name) scopes.push(...namedTableScopes(source, holder));
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return [...new Set(scopes)];
}

/**
 * The scopes of the registering call the object sits in (`argumentScopes`); else of the table
 * keymap it sits in; else of each registering call handed the table it is kept in.
 */
function scopesOf(node: ts.Node): string[] {
  for (let at: ts.Node | undefined = node.parent; at !== undefined; at = at.parent) {
    if (registers(at)) return argumentScopes(at.arguments[0]);
  }
  const table = tableScope(node);
  if (table !== undefined) return [table];
  const name = tableName(node);
  return name === undefined ? [] : namedTableScopes(node.getSourceFile(), name);
}

/** The keys a binding is written with, each undefined where it is no literal: one key, a list, or
 *  the name of a list its file declares or takes from a module beside it. */
function writtenKeys(node: ts.Expression | undefined): (string | undefined)[] {
  if (node === undefined) return [];
  if (ts.isAsExpression(node)) return writtenKeys(node.expression);
  if (ts.isArrayLiteralExpression(node)) return node.elements.map(literal);
  if (!ts.isIdentifier(node)) return [literal(node)];
  const source = node.getSourceFile();
  const taken = namedImports(source).find((entry) => entry.name === node.text);
  if (taken === undefined) return writtenKeys(constantOf(source, node.text));
  if (!taken.from.startsWith("./")) return [];
  const module = join(dirname(source.fileName), `${taken.from}.ts`);
  return existsSync(module) ? writtenKeys(constantOf(parseScript(module), taken.imported)) : [];
}

/** Every key binding with literal keys in one file. */
export function keyRegistrations(
  path: string,
  text = readFileSync(path, "utf8")
): KeyRegistration[] {
  const source = parseScript(path, text);
  const file = relative(PACKAGE_ROOT, path).split(sep).join("/");
  const found: KeyRegistration[] = [];
  const visit = (node: ts.Node) => {
    if (
      ts.isObjectLiteralExpression(node) &&
      (hasMember(node, "label") || hasMember(node, "run")) &&
      !hasMember(node, "enabled")
    ) {
      const texts = writtenKeys(property(node, "keys"));
      const line = source.getLineAndCharacterOfPosition(node.getStart()).line + 1;
      const idNode = property(node, "id");
      const id = literal(idNode);
      const label = labelText(property(node, "label"));
      const where = `${file}:${line}`;
      const inEditable = literalBoolean(property(node, "inEditable"), where);
      const palette = literalBoolean(property(node, "palette"), where);
      const scopes = scopesOf(node);
      for (const scope of scopes.length === 0 ? [undefined] : scopes) {
        for (const text of texts) {
          if (text !== undefined) {
            found.push({
              file,
              line,
              scope,
              id,
              label,
              keys: text,
              inEditable,
              palette,
              effect: literal(property(node, "effect")),
            });
          }
        }
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return found;
}

/** Upstream's files tl-dispatch can mount: its app and entry never load here. */
const NEVER_MOUNTED = new Set(["app.tsx", "main.tsx"]);

/** Every key binding with literal keys in upstream's web source, tests left out. */
export function upstreamKeyRegistrations(root = UPSTREAM_WEB): KeyRegistration[] {
  const found: KeyRegistration[] = [];
  for (const entry of readdirSync(root, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile() || !/\.tsx?$/.test(entry.name) || /\.test\.tsx?$/.test(entry.name))
      continue;
    const path = join(entry.parentPath, entry.name);
    const file = relative(root, path);
    if (NEVER_MOUNTED.has(file) || file.split(sep).includes("__tests__")) continue;
    found.push(...keyRegistrations(path));
  }
  return found;
}
