import { describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { declarationProblems, RULES, themeTokens } from "@legion/ui/test/design-rules";
import type { SourceFile } from "@legion/ui/test/source";
import { EXEMPT } from "./design-config";
import { type AllowedControl, controlTests, type RefusedControl } from "./design-rows";
import { compiledDeclarations, designViolations } from "./design-rules";
import { sourceFiles, testFiles } from "./source";

/** The tests of a feature or a part that mock a module of `src/data`: the data layer's seams are
 *  its fakes, and a module mock outlives its file. */
const dataMocks = (files: readonly SourceFile[]) =>
  files
    .filter(
      ({ path, text }) =>
        /^src\/(features|parts)\//.test(path) &&
        [...text.matchAll(/mock\.module\(\s*["'`]([^"'`]+)/g)].some(
          ([, spec = ""]) =>
            spec.startsWith("@/data/") || join(dirname(path), spec).startsWith("src/data/")
        )
    )
    .map((file) => file.path);

const REFUSED: readonly RefusedControl[] = [
  ["tsx", '<p className="bg-[red]">', "raw colour"],
  ["tsx", '<p className="bg-[color:#123456]">', "raw colour"],
  ["tsx", '<p className="shadow-[0_0_0_1px_#123456]">', "raw colour"],
  ["tsx", '<p className="text-sky-700">', "raw colour"],
  ["tsx", '<p className="hover:bg-slate-100/50">', "raw colour"],
  ["tsx", '<p className="text-white">', "raw colour"],
  ["tsx", '<p className="bg-page-paper">', "raw colour"],
  ["tsx", '<p className="shadow-sm">', "raw colour"],
  ["tsx", '<p className="bg-(--brand)">', "outside the theme"],
  ["tsx", '<p className="text-muted-foreground/40">', "reduced opacity"],
  ["tsx", '<a className="focus-visible:ring-ring/50">', "focus"],
  ["tsx", '<a className="focus-visible:outline-chart-5">', "focus"],
  ["tsx", '<a className="ring-chart-3">', "focus"],
  ["tsx", '<a className="outline-focus/60">', "focus"],
  ["tsx", '<p className="rounded-(--x)">', "radius"],
  ["tsx", '<p className="rounded-[6px]">', "radius"],
  ["tsx", '<p className="rounded-xs">', "radius"],
  ["tsx", '<span className="rounded-full px-2">', "only a dot or an avatar is round"],
  ["tsx", 'const BADGE = "md:rounded-full bg-card";', "only a dot or an avatar is round"],
  ["tsx", '<span className="rounded-full size-fit">', "only a dot or an avatar is round"],
  ["tsx", '<span className="rounded-full size-auto">', "only a dot or an avatar is round"],
  ["tsx", '<span className="rounded-full size-full">', "only a dot or an avatar is round"],
  ["tsx", '<span className="rounded-l-full rounded-r-full">', "radius"],
  ["tsx", '<span className="rounded-s-full rounded-e-full">', "radius"],
  ["tsx", '<span className="rounded-t-full rounded-b-full">', "radius"],
  ["tsx", '<span className="size-2 rounded-tl-full">', "radius"],
  ["tsx", '<p className="rounded-2xl">', "radius"],
  ["tsx", '<p className="rounded-3xl">', "radius"],
  ["tsx", '<p className="rounded-[calc(var(--radius)*2)]">', "radius"],
  ["css", ".x { border-radius: calc(var(--radius-lg) * 2); }", "radius"],
  ["css", ".x { --tw-shadow: var(--shadow-lg); }", "colour outside"],
  ["tsx", '<p className="rounded-[calc(infinity*1px)]">', "radius"],
  ["css", ".x { border-radius: calc(infinity * 1px); }", "radius"],
  // A name that also holds a colour word is still held to the radius and motion rules.
  ["css", ".x { --shadow-radius: 9px; }", "radius"],
  ["tsx", '<p className="[--shadow-radius:9px]" />', "radius"],
  ["css", ".x { transition-shadow: 1s; }", "motion only"],
  ["tsx", '<div className="transition-all">', "motion"],
  ["tsx", '<div className="translate-x-1">', "motion"],
  ["tsx", '<div className="hover:scale-105">', "motion"],
  ["tsx", '<div className="animate-spin">', "motion"],
  ["tsx", '<button className="motion-safe:active:scale-[0.96]">', "nothing scales"],
  ["tsx", '<button className="motion-safe:active:not-disabled:scale-95">', "nothing scales"],
  ["tsx", '<button className="motion-safe:transition-[color,scale]">', "nothing scales"],
  ["tsx", '<button className="motion-safe:transition">', "nothing scales"],
  ["tsx", '<a className="motion-safe:transition-colors">', "opacity alone"],
  ["tsx", '<div className="z-50">', "a layer names its theme token"],
  ["css", ".x { z-index: 50; }", "a layer names its theme token"],
  ["tsx", "<p style={{ zIndex: 50 }} />", "a layer set in a style"],
  ["tsx", '<div className="z-(--layer-bogus)">', "a layer names its theme token"],
  [
    "tsx",
    '<div className="motion-safe:duration-(--duration-slow)">',
    "a fade's length names its theme token",
  ],
  [
    "css",
    "@media (prefers-reduced-motion: no-preference) { .x { transition-property: opacity; transition-duration: var(--duration-bogus); } }",
    "a fade's length names its theme token",
  ],
  ["tsx", '<div className="[--layer-overlay:9999] z-overlay">', "declared in the theme alone"],
  ["css", ":root { --layer-overlay: 9999; }", "declared in the theme alone"],
  ["css", ":root { --duration-popup: 2s; }", "declared in the theme alone"],
  ["css", ":root { --default-transition-duration: 2s; }", "declared in the theme alone"],
  [
    "tsx",
    '<div className="[--default-transition-duration:2s] motion-safe:transition-opacity">',
    "declared in the theme alone",
  ],
  ["tsx", '<a className="[@layer_properties]:ring-[red]">', "focus"],
  [
    "css",
    "@layer properties { *, ::before, ::after, ::backdrop { --tw-ring-color: red; } }",
    "focus",
  ],
  ["css", "@theme inline { --opacity-disabled: 1; }", "declared in the theme alone"],
  ["css", "@theme inline { --z-index-top: 9999; }", "declared in the theme alone"],
  ["css", "@theme inline { --transition-duration-slow: 2s; }", "declared in the theme alone"],
  ["css", "@theme { --z-index-overlay-*: initial; }", "declared in the theme alone"],
  ["css", "@theme { --opacity-*: initial; }", "declared in the theme alone"],
  ["css", "@theme { --z-*: initial; }", "declared in the theme alone"],
  ["css", "@theme { --*: initial; }", "declared in the theme alone"],
  [
    "css",
    "@property --\\6c ayer-overlay { syntax: '*'; inherits: false; initial-value: 9999; }",
    "declared in the theme alone",
  ],
  [
    "css",
    "@PROPERTY --LAYER-overlay { syntax: '*'; inherits: false; initial-value: 9999; }",
    "declared in the theme alone",
  ],
  ["css", "@keyframes k { to { --layer-overlay: 9999; } }", "declared in the theme alone"],
  ["css", ":root { --\\6c ayer-overlay: 9999; }", "declared in the theme alone"],
  [
    "tsx",
    '<div className="motion-safe:transition-opacity motion-safe:duration-150">',
    "a fade's length names its theme token",
  ],
  [
    "tsx",
    '<div className="motion-safe:[transition:opacity_1s]">',
    "a fade's length names its theme token",
  ],
  [
    "css",
    "@media (prefers-reduced-motion: no-preference) { .x { transition: opacity var(--duration-popup); } }",
    "a fade's length names its theme token",
  ],
  [
    "css",
    "@media (prefers-reduced-motion: no-preference) { .x { transition-duration: 150ms; } }",
    "a fade's length names its theme token",
  ],
  ["tsx", '<a className="transition-colors">', "opacity alone"],
  ["tsx", '<a className="motion-safe:transition-[background-color]">', "opacity alone"],
  [
    "css",
    "@media (prefers-reduced-motion: no-preference) { .x { transition: opacity 150ms, color 150ms; } }",
    "opacity alone",
  ],
  ["tsx", '<button className="cursor-pointer">', "default cursor"],
  ["tsx", '<a className="hover:cursor-pointer">', "default cursor"],
  ["tsx", "<p style={{ cursor: 'pointer' }} />", "a cursor set in a style"],
  ["tsx", "<p style={{ scale: 0.96 }} />", "a scale set in a style"],
  ["tsx", '<input accept="image/*" />;\n<p className="text-sky-700" />; // */', "raw colour"],
  ["tsx", "<p style={{ borderRadius: 3 }} />", "a radius set in a style"],
  ["tsx", '<p style={{ color: "var(--card)" }} />', "a colour set in a style"],
  ["tsx", '<p style={{ "--background": "#fff" }} />', "a custom property"],
  ["tsx", "<p style={{ transition: 'all 1s' }} />", "motion set in a style"],
  ["tsx", "<p style={{ minHeight: 30 }} />", "a height set in a style"],
  ["tsx", "<p style={{ textWrap: 'balance' }} />", "a style or a stylesheet"],
  ["tsx", "<p style={{ WebkitFontSmoothing: 'auto' }} />", "a style or a stylesheet"],
  ["tsx", "el.style.setProperty('Text-Wrap', 'balance');", "a style or a stylesheet"],
  ["tsx", "el.style.setProperty('-WEBKIT-FONT-SMOOTHING', 'auto');", "a style or a stylesheet"],
  ["tsx", "el.style.setProperty('HEIGHT', '30px');", "a height set in a style"],
  ["tsx", "el.style.setProperty('COLOR', 'red');", "a colour set in a style"],
  ["tsx", "el.style.setProperty('Transition', 'all 1s');", "motion set in a style"],
  ["tsx", "<p style={{ Height: 30 }} />", "a height set in a style"],
  ["tsx", "<p style={{ Transition: 'all 1s' }} />", "motion set in a style"],
  ["tsx", "<p style={{ 'Border-Radius': '4px' }} />", "a radius set in a style"],
  ["tsx", "<p style={{ 'BACKGROUND-COLOR': 'red' }} />", "a colour set in a style"],
  ["tsx", "el.style.setProperty('minHeight', '30px');", "a height set in a style"],
  ["tsx", "el.style.Height = '30px';", "a height set in a style"],
  ["tsx", "el.style['MinHeight'] = '30px';", "a height set in a style"],
  ["tsx", "<p style={{ textDecoration: 'underline red' }} />", "a colour set in a style"],
  ["tsx", "<p style={{ WebkitTransition: 'all 1s' }} />", "motion set in a style"],
  ["tsx", "<p style={{ msTransition: 'all 1s' }} />", "motion set in a style"],
  ["tsx", "<p style={{ webkitTransition: 'all 1s' }} />", "motion set in a style"],
  ["tsx", "<p style={{ 'webkit-transition': 'all 1s' }} />", "motion set in a style"],
  ["tsx", "<p style={{ WebkitLogicalHeight: 30 }} />", "a height set in a style"],
  ["tsx", "<p style={{ WebkitBorderStart: '1px solid red' }} />", "a colour set in a style"],
  ["tsx", "<p style={{ rowRule: '1px solid red' }} />", "a colour set in a style"],
  // WebKit sets a width and a height for `size` on an element.
  ["tsx", "<p style={{ minSize: 30 }} />", "a height set in a style"],
  ["tsx", "el.style.cssText += 'color: red';", "hides its properties"],
  ["tsx", "el.style.color ||= 'red';", "a colour set in a style"],
  ["tsx", "el.style.cssText &&= 'color: red';", "hides its properties"],
  ["tsx", "el.style['cssText'] = 'color: red';", "hides its properties"],
  ["tsx", "<p style={{ cssText: 'color: red' }} />", "hides its properties"],
  ["css", ".x { -webkit-border-start: 1px solid var(--nope); }", "colour outside"],
  ["css", ".x { -webkit-column-rule: 1px solid var(--nope); }", "colour outside"],
  ["tsx", "<p style={{ WebkitTextStroke: '1px red' }} />", "a colour set in a style"],
  [
    "tsx",
    "<p style={{ borderImage: 'linear-gradient(red, blue) 1' }} />",
    "a colour set in a style",
  ],
  ["tsx", "<p style={{ textEmphasis: 'dot red' }} />", "a colour set in a style"],
  ["tsx", "<p style={{ all: 'initial' }} />", "every property set in a style"],
  ["tsx", "(el.style).color = 'red';", "a colour set in a style"],
  ["tsx", "el.style!.color = 'red';", "a colour set in a style"],
  ["tsx", "(el.style).setProperty('color', 'red');", "a colour set in a style"],
  ["tsx", "el.style!.setProperty('color', 'red');", "a colour set in a style"],
  ["tsx", "Object.assign(el.style!, { color: 'red' });", "a colour set in a style"],
  ["tsx", "Object.assign((el.style), { color: 'red' });", "a colour set in a style"],
  ["tsx", "Object.assign(a || el.style, { color: 'red' });", "a colour set in a style"],
  ["tsx", "Object.assign(el as typeof x.style, { color: 'red' });", "a colour set in a style"],
  ["tsx", "(a || el.style).color = 'red';", "a colour set in a style"],
  ["tsx", "(el.style as CSSStyleDeclaration).color = 'red';", "a colour set in a style"],
  ["ts", "(<any>el.style).color = 'red';", "a colour set in a style"],
  ["tsx", "(el.style satisfies CSSStyleDeclaration).color = 'red';", "a colour set in a style"],
  ["tsx", "el['style'].color = 'red';", "a colour set in a style"],
  ["tsx", "(el.style.color) = 'red';", "a colour set in a style"],
  ["tsx", "(el.style.setProperty)('color', 'red');", "a colour set in a style"],
  ["tsx", "(el.attributeStyleMap).set('color', 'red');", "a colour set in a style"],
  ["tsx", "(Object.assign)(el.style, { color: 'red' });", "a colour set in a style"],
  ["tsx", "(Object).assign(el.style, { color: 'red' });", "a colour set in a style"],
  [
    "tsx",
    "(Object as ObjectConstructor).assign(el.style, { color: 'red' });",
    "a colour set in a style",
  ],
  [
    "css",
    ".x { -webkit-text-fill-color: color-mix(in oklab, var(--foreground) 40%, transparent); }",
    "reduced opacity",
  ],
  ["tsx", '<p className="[-epub-text-transform:uppercase]">', "raw size, weight"],
  ["css", ".x { -epub-text-emphasis: dot var(--nope); }", "colour outside"],
  ["tsx", "<p style={{ epubTextEmphasis: 'dot red' }} />", "a colour set in a style"],
  ["tsx", "<p style={{ EpubTextEmphasis: 'dot red' }} />", "a colour set in a style"],
  ["css", ".x { -webkit-transition: transform 1s; }", "motion only"],
  ["css", ".x { -webkit-animation: spin 1s; }", "motion only"],
  ["css", ".x { -webkit-transform: scale(1.1); }", "motion only"],
  ["css", ".x { scale: 2; }", "motion only"],
  ["css", ".x { -moz-transition: transform 1s; }", "motion only"],
  [
    "css",
    "@media (prefers-reduced-motion: no-preference) { .x { -webkit-transition: transform 1s; } }",
    "nothing scales",
  ],
  [
    "css",
    "@media (prefers-reduced-motion: no-preference) { .x { -webkit-transition: color 1s; } }",
    "opacity alone",
  ],
  ["tsx", "<p style={{ WebkitTransform: 'scale(1.1)' }} />", "motion set in a style"],
  ["tsx", "<p style={{ transform: 'translateX(4px)' }} />", "motion set in a style"],
  ["tsx", "<p style={{ listStyleImage: 'linear-gradient(red, blue)' }} />", "an image set"],
  ["tsx", "<p style={{ listStyle: 'inside linear-gradient(red, blue)' }} />", "an image set"],
  ["tsx", "<p style={{ colorScheme: 'dark' }} />", "a colour set in a style"],
  ["tsx", "<p style={{ zoom: 2 }} />", "a height set in a style"],
  ["tsx", "<p style={{ aspectRatio: '1' }} />", "a height set in a style"],
  ["tsx", "el.setAttribute('style', 'color: red');", "hides its properties"],
  ["tsx", "el.attributeStyleMap.set('color', 'red');", "a colour set in a style"],
  ["tsx", "el.attributeStyleMap.append('transition', 'all 1s');", "motion set in a style"],
  ["tsx", "Object.assign(el.style, theme);", "so the rule can read it"],
  ["tsx", "Object.assign(el.style, { color: 'red' } as object);", "a colour set in a style"],
  ["tsx", "el.style = 'color: red';", "hides its properties"],
  [
    "tsx",
    // biome-ignore lint/suspicious/noTemplateCurlyInString: the text is a control file's source, whose template the rule reads
    "el.style = `color: ${tone}`;",
    "hides its properties",
  ],
  ["tsx", "el['style'] = 'color: red';", "hides its properties"],
  ["tsx", "el.style = 'color: ' + tone;", "hides its properties"],
  ["tsx", "el.style = on ? 'color: red' : '';", "hides its properties"],
  ["tsx", "el.style = css ?? 'color: red';", "hides its properties"],
  ["tsx", "el.style = on && 'color: red';", "hides its properties"],
  [
    "tsx",
    // biome-ignore lint/suspicious/noTemplateCurlyInString: the text is a control file's source, whose template the rule reads
    "el.style = `${p}: ${v}`;",
    "hides its properties",
  ],
  ["tsx", "el.style = p + ': ' + v;", "hides its properties"],
  ["tsx", "el.style = 'color:' + '//x';", "hides its properties"],
  ["tsx", "el.style = ['color: red', x].join(';');", "hides its properties"],
  ["tsx", "el.style = (0, 'color: red');", "hides its properties"],
  ["tsx", "el.style = ((<T,>() => 'color: red')<string>)();", "hides its properties"],
  ["tsx", "el.setAttribute('STYLE', 'color: red');", "hides its properties"],
  ["tsx", "el.setAttributeNS(null, 'style', 'color: red');", "hides its properties"],
  ["tsx", "el['attributeStyleMap'].set('color', 'red');", "a colour set in a style"],
  ["tsx", "<p style={({ color: 'red' })} />", "a colour set in a style"],
  ["tsx", "const panelStyle = { color: 'red' } as const;", "a colour set in a style"],
  ["tsx", "<p style={{ content: 'none' }} />", "an image set in a style"],
  ["css", ".x::before { content: linear-gradient(red, blue); }", "raw colour"],
  ["tsx", '<p className="[content:linear-gradient(red,blue)]">', "raw colour"],
  // A prefixed name no browser reads as a name-valued property: its colour word is a colour.
  ["css", ".x { -webkit-content: red; }", "raw colour"],
  ["tsx", '<p className="[-webkit-content:red]" />', "raw colour"],
  ["tsx", "<p style={{ scrollBehavior: 'smooth' }} />", "motion set in a style"],
  ["css", ".x { scroll-behavior: smooth; }", "motion only"],
  ["css", ".x { scroll-behavior: smooth !important; }", "motion only"],
  ["css", ".x { scroll-behavior: SMOOTH; }", "motion only"],
  ["tsx", '<html className="!scroll-smooth">', "motion only"],
  ["tsx", '<html className="scroll-smooth">', "motion only"],
  ["tsx", "<p style={{ containIntrinsicHeight: 40 }} />", "a height set in a style"],
  ["tsx", "const ROW_STYLE = { color: 'red' };", "a colour set in a style"],
  ["tsx", "const rowSX = { color: 'red' };", "a colour set in a style"],
  ["tsx", "const ROWSTYLE = { color: 'red' };", "a colour set in a style"],
  ["tsx", "el.setAttribute(('style'), 'color: red');", "hides its properties"],
  ["tsx", "el.setAttribute('style' as string, 'color: red');", "hides its properties"],
  ["tsx", "el.style.setProperty(('color'), 'red');", "a colour set in a style"],
  ["tsx", "el.style[('color')] = 'red';", "a colour set in a style"],
  ["tsx", "<p style={{ [('color')]: 'red' }} />", "a colour set in a style"],
  ["tsx", "el.style['setProperty']('color', 'red');", "a colour set in a style"],
  ["tsx", "Object['assign'](el.style, { color: 'red' });", "a colour set in a style"],
  ["tsx", "const BOXSX = { color: 'red' };", "a colour set in a style"],
  ["tsx", "const rows = { rowStyle: { color: 'red' } };", "a colour set in a style"],
  ["tsx", "const rows = { sTyle: { color: 'red' } };", "a colour set in a style"],
  ["tsx", "const sTyle = { color: 'red' };", "a colour set in a style"],
  // Key kinds read by the camelised name in any case, the style names, the `CSSProperties`
  // text test and the literal style prop.
  ["tsx", "<p style={{ BACKGROUNDCOLOR: 'red' }} />", "a colour set in a style"],
  ["tsx", "el.style.setProperty('MINHEIGHT', '30px');", "a height set in a style"],
  ["tsx", "<p style={{ transitionduration: '1s' }} />", "motion set in a style"],
  ["tsx", "const rowstyle = { color: 'red' };", "a colour set in a style"],
  ["tsx", "const lifestyle = { color: 'red' };", "a colour set in a style"],
  [
    "tsx",
    "const tile: Partial<NotCSSPropertiesLike> = { color: 'red' };",
    "a colour set in a style",
  ],
  ["tsx", "const tile = { color: 'red' } as NotCSSProperties;", "a colour set in a style"],
  ["tsx", "<p style={{ top: 4 } satisfies CSSProperties} />", "so the rule can read it"],
  ["tsx", "<p style={({ top: 4 })} />", "so the rule can read it"],
  ["tsx", "el.style.setProperty(name, 'red');", "named by an expression"],
  ["tsx", "el.style[name] = 'red';", "named by an expression"],
  ["tsx", "<p style={{ [name]: 'red' }} />", "named by an expression"],
  ["tsx", "<p style={{ ...base }} />", "so the rule can read it"],
  ["tsx", "const tile = { color: 'red' } satisfies CSSProperties;", "a colour set in a style"],
  [
    "tsx",
    "const tile: Partial<React.CSSProperties> = { color: 'red' };",
    "a colour set in a style",
  ],
  ["tsx", "const tile: CSSProperties | undefined = { color: 'red' };", "a colour set in a style"],
  ["css", ".x { list-style-image: linear-gradient(var(--nope), var(--nope)); }", "colour outside"],
  ["tsx", "el.style.setProperty('boxShadow', 'none');", "a colour set in a style"],
  // Every key kind `styleKeyKind` reads, in an object taken for a style by its name or its type.
  ["tsx", "const lifestyle = { all: 1 };", "every property set in a style"],
  ["tsx", "const lifestyle = { background: 'red' };", "a colour set in a style"],
  ["tsx", "const lifestyle = { boxShadow: 'none' };", "a colour set in a style"],
  ["tsx", "const lifestyle = { cursor: 'default' };", "a cursor set in a style"],
  ["tsx", "const lifestyle = { scale: 2 };", "a scale set in a style"],
  ["tsx", "const lifestyle = { '--x': 'red' };", "a custom property"],
  ["tsx", "const lifestyle = { textWrap: 'balance' };", "a style or a stylesheet"],
  // A key whose value is an object is read by `styleKeyKind` alone.
  ["tsx", "<p style={{ background: {} }} />", "a colour set in a style"],
  // Every object under a style-named variable is a style: a variant map's keys are read too.
  [
    "tsx",
    "const buttonStyles = { variants: { color: { primary: 'x' } } };",
    "a colour set in a style",
  ],
  [
    "tsx",
    "const tile: Omit<CSSProperties, 'color'> = { background: 'red' };",
    "a colour set in a style",
  ],
  [
    "tsx",
    "const tile: import('react').CSSProperties = { cursor: 'default' };",
    "a cursor set in a style",
  ],
  ["tsx", "const tile: CSSPropertiesWithVars = { '--x': 'red' };", "a custom property"],
  [
    "tsx",
    "const tile = { border: '1px solid red' } as NotCSSProperties;",
    "a colour set in a style",
  ],
  ["tsx", "<p style={{ 'text-wrap': 'balance' }} />", "a style or a stylesheet"],
  ["tsx", "<p style={{ 'Text-Wrap': 'balance' }} />", "a style or a stylesheet"],
  ["tsx", "<p style={{ textWrapStyle: 'pretty' }} />", "a style or a stylesheet"],
  ["tsx", "<p style={{ textWrapMode: 'nowrap' }} />", "a style or a stylesheet"],
  ["tsx", "<p style={{ '-webkit-font-smoothing': 'auto' }} />", "a style or a stylesheet"],
  ["tsx", "<p style={{ MozOsxFontSmoothing: 'grayscale' }} />", "a style or a stylesheet"],
  ["tsx", "<p style={{ '-moz-osx-font-smoothing': 'auto' }} />", "a style or a stylesheet"],
  ["tsx", "<p style={styles} />", "object literal"],
  ["tsx", "const panelStyle = { backgroundColor: 'red' };", "a colour set in a style"],
  ["tsx", "element.style.borderRadius = '4px';", "a radius set in a style"],
  ["tsx", "element.style.setProperty('--card', 'red');", "a custom property"],
  ["tsx", "<style>{'.x { color: red }'}</style>", "inline stylesheet"],
  ["tsx", 'import { card } from "@upstream-dispatch/theme/classes";', "upstream's theme roles"],
  ["tsx", '<button className="h-10">', "control height"],
  ["tsx", '<button className="md:h-[30px]">', "control height"],
  ["tsx", '<input type="checkbox" className="size-5" />', "control height"],
  ["tsx", '<Button className="h-8">', "control height"],
  ["tsx", '<p className="text-sm">', "raw size, weight"],
  ["tsx", '<p className="md:text-xs/5">', "raw size, weight"],
  ["tsx", '<p className="font-medium">', "raw size, weight"],
  ["tsx", '<p className="leading-none">', "raw size, weight"],
  ["tsx", '<p className="tracking-widest">', "raw size, weight"],
  ["tsx", '<p className="uppercase">', "raw size, weight"],
  ["tsx", '<p className="lowercase">', "raw size, weight"],
  ["tsx", '<p className="text-[13px]">', "raw size, weight"],
  ["tsx", '<p className="md:font-[550]">', "raw size, weight"],
  ["tsx", '<p className="text-(length:--size)">', "raw size, weight"],
  ["tsx", '<p className="text-[length:var(--size)]">', "raw size, weight"],
  ["tsx", '<p className="text-[calc(1rem+1px)]">', "raw size, weight"],
  ["tsx", '<p className="font-(weight:--weight)">', "raw size, weight"],
  ["tsx", '<p className="[font-size:13px]">', "raw size, weight"],
  ["tsx", '<p className="md:[font-weight:550]">', "raw size, weight"],
  ["tsx", '<p className="[line-height:2]">', "raw size, weight"],
  ["tsx", '<p className="[letter-spacing:.1em]">', "raw size, weight"],
  ["tsx", '<p className="[text-transform:uppercase]">', "raw size, weight"],
  ["tsx", '<h2 className="text-balance">', "`text-wrap*` property or font smoothing"],
  ["tsx", '<p className="wrap-pretty">', "`text-wrap*` property or font smoothing"],
  ["tsx", '<p className="[text-wrap-style:stable]">', "`text-wrap*` property or font smoothing"],
  ["tsx", '<p className="text-nowrap">', "`text-wrap*` property or font smoothing"],
  ["tsx", '<p className="subpixel-antialiased">', "`text-wrap*` property or font smoothing"],
  ["tsx", '<p className="[font-smooth:auto]">', "`text-wrap*` property or font smoothing"],
  [
    "tsx",
    '<p className="[-moz-osx-font-smoothing:grayscale]" />',
    "`text-wrap*` property or font smoothing",
  ],
  ["jsx", '<p className="text-sky-700">', "raw colour"],
  ["css", ".x { color: #123456; }", "raw colour"],
  ["css", ".x { color: rebeccapurple; }", "raw colour"],
  ["css", ".x { border-radius: 6px; }", "radius"],
  ["css", ".x { outline: 2px solid var(--chart-5); }", "focus"],
  ["css", ".x { animation: spin 1s; }", "motion"],
  ["css", ".x { @apply bg-sky-700; }", "@apply"],
  ["tsx", '<p className="border-l border-l-primary">', "coloured left border"],
  ["tsx", '<p className="border-s-2 border-s-danger">', "coloured left border"],
  ["tsx", '<p className="border-x border-x-primary">', "coloured left border"],
  ["tsx", '<p className="border-l-4 border-primary">', "coloured left border"],
  ["tsx", '<p className="!border-l-4 border-primary">', "coloured left border"],
  ["tsx", 'const ROW = "md:border-l-2 rounded-md md:border-danger";', "coloured left border"],
  [
    "tsx",
    '<p className={cn("border-l-4 pl-2", on && "border-primary")} />',
    "coloured left border",
  ],
  [
    "tsx",
    // biome-ignore lint/suspicious/noTemplateCurlyInString: the text is a control file's source, whose template the rule reads
    'const ACCENT = "border-primary";\n<p className={`border-l-2 pl-2 ${ACCENT}`} />;',
    "coloured left border",
  ],
  [
    "tsx",
    'const row = cva("border-l-4", { variants: { tone: { danger: "border-danger" } } });',
    "coloured left border",
  ],
  ["tsx", '<p className="[border-left:3px_solid_var(--primary)]">', "coloured left border"],
  ["css", ".row { border-left: 3px solid var(--primary); }", "coloured left border"],
  // A left width alone takes the text's colour; a neutral colour of another variant leaves it.
  ["tsx", '<p className="border-l-4 pl-3">', "coloured left border"],
  ["tsx", '<p className="border-l-4 border-primary dark:border-l-border">', "coloured left border"],
  ["tsx", '<p className="has-[>svg]:border-l-4 border-primary">', "coloured left border"],
  ["tsx", 'const row = clsx("border-l-2", on && "border-primary");', "coloured left border"],
  ["tsx", 'const row = ui.cn("border-l-2", on && "border-primary");', "coloured left border"],
  [
    "tsx",
    'const row = (cn as typeof cn)("border-l-2", on && "border-primary");',
    "coloured left border",
  ],
  [
    "tsx",
    'const TONE = { danger: "border-danger" };\n<p className={cn("border-l-4", TONE.danger)} />;',
    "coloured left border",
  ],
  [
    "tsx",
    // biome-ignore lint/suspicious/noTemplateCurlyInString: the text is a control file's source, whose template the rule reads
    'const ACCENT = "border-primary";\nconst x = textVariants({ className: `border-l-2 ${ACCENT}` });',
    "coloured left border",
  ],
  ["css", ".row { border-left-width: 4px; border-color: var(--primary); }", "coloured left border"],
  [
    "css",
    ".row { border: solid var(--primary); border-width: 0 0 0 4px; }",
    "coloured left border",
  ],
  ["css", ".row { border-inline-start-color: var(--danger); }", "coloured left border"],
  ["css", ".row { -webkit-border-start: 3px solid var(--primary); }", "coloured left border"],
  ["css", ".row { -webkit-border-start-color: var(--danger); }", "coloured left border"],
  [
    "css",
    ".row { -webkit-border-start-width: 4px; border-color: var(--primary); }",
    "coloured left border",
  ],
  [
    "css",
    ".row { -webkit-border-inline-start-width: 4px; border-color: var(--primary); }",
    "coloured left border",
  ],
  ["css", ".x { text-wrap: balance; }", "`text-wrap*` property or font smoothing"],
  ["css", ".x { text-wrap-mode: nowrap; }", "`text-wrap*` property or font smoothing"],
  ["css", ".x { -webkit-font-smoothing: auto; }", "`text-wrap*` property or font smoothing"],
  ["css", ".x { font-smooth: never; }", "`text-wrap*` property or font smoothing"],
  ["css", ".x { -moz-osx-font-smoothing: grayscale; }", "`text-wrap*` property or font smoothing"],
  // An important colour for every edge beats a neutral left colour that is not important.
  ["tsx", '<p className="border-l-4 border-l-border !border-primary">', "coloured left border"],
  [
    "tsx",
    '<p className="border-l-4 border-l-transparent !border-primary">',
    "coloured left border",
  ],
  [
    "css",
    ".row { border-left-width: 4px; border-color: var(--primary) !important; border-left-color: var(--border); }",
    "coloured left border",
  ],
  // A class that sets every edge's width can give the left one a width the right one lacks.
  ["tsx", '<p className="[border-width:0_0_0_4px] border-primary">', "coloured left border"],
  // An important width is a width.
  [
    "css",
    ".a { border-width: 0 0 0 4px !important; border-color: var(--primary); }",
    "coloured left border",
  ],
  // A class whose variant names `group` sets that edge on itself, not on the `group` element.
  [
    "tsx",
    '<p className="group border-l-4 border-primary"><i className="[.group_&]:!border-l-0" /></p>',
    "coloured left border",
  ],
  [
    "tsx",
    '<p className="group border-l-4 border-primary"><i className="in-[.group]:!border-l-0" /></p>',
    "coloured left border",
  ],
  [
    "tsx",
    '<p className="group border-l-4 border-primary"><i className="[.group_&]:border-l-border" /></p>',
    "coloured left border",
  ],
  // A left shorthand gives the left edge a width, medium when it names none, and its colour.
  ["css", ".r { border-left: 4px solid; border-color: var(--primary); }", "coloured left border"],
  ["css", ".r { border-left: solid; border-color: var(--primary); }", "coloured left border"],
  [
    "css",
    ".r { border-left: 4px solid var(--border); border-color: var(--primary); }",
    "coloured left border",
  ],
  // In a stylesheet, of two declarations of equal importance for one edge, the later wins.
  [
    "css",
    ".row { border-left-width: 4px; border-left-color: var(--border); border-color: var(--primary); }",
    "coloured left border",
  ],
  [
    "css",
    ".row { border-left-width: 4px; border-left-color: var(--border) !important; border-color: var(--primary) !important; }",
    "coloured left border",
  ],
  [
    "css",
    ".a { border-left-width: 0 !important; border-left-width: 4px !important; border-color: var(--primary); }",
    "coloured left border",
  ],
  // A `border` shorthand resets the left width only where it beats it: an important width, or a
  // width of a variant Tailwind puts after the shorthand.
  ["tsx", '<p className="!border-l-4 [border:solid_var(--primary)]">', "coloured left border"],
  ["tsx", '<p className="md:border-l-4 [border:solid_var(--primary)]">', "coloured left border"],
  // A `var()` with a fallback is one value of a `border-width`.
  [
    "css",
    ".r { border-width: 0 0 0 var(--w, 4px); border-color: var(--primary); }",
    "coloured left border",
  ],
  // In a class list, of two equal declarations for one edge the later in the compiled CSS wins:
  // Tailwind puts `[border-color:...]` before `border-primary`.
  [
    "tsx",
    '<p className="border-l-4 [border-color:var(--primary)_var(--border)] border-primary">',
    "coloured left border",
  ],
  // Any whitespace parts a box value's sides and a shorthand's tokens, a tab or a newline too.
  [
    "css",
    ".r { border-width: 0\t0\t0\t4px; border-color: var(--primary); }",
    "coloured left border",
  ],
  [
    "css",
    ".r { border-width: 0\n0\n0\n4px; border-color: var(--primary); }",
    "coloured left border",
  ],
  // A `border-color` is read side by side: a text-coloured left value beside a neutral one colours it.
  [
    "css",
    ".r { border-left-width: 4px; border-color: var(--border) currentcolor; }",
    "coloured left border",
  ],
  [
    "tsx",
    '<p className="[border-width:0_0_0_4px] [border-color:var(--border)_currentcolor]">',
    "coloured left border",
  ],
  // A left shorthand's width may be a width token with a fallback, and with no colour its edge takes
  // the text's.
  [
    "css",
    ".r { border-color: var(--primary); border-left: var(--border-width, 4px) solid; }",
    "coloured left border",
  ],
  ["css", ".r { border-left: 4px solid; }", "coloured left border"],
  // Of two declarations for one edge, the heavier selector wins before the later one: a `hover:`
  // colour beats an `md:` neutral left colour that Tailwind puts after it.
  [
    "tsx",
    '<p className="md:border-l-4 md:border-l-border hover:border-primary">',
    "coloured left border",
  ],
  [
    "tsx",
    '<p className="md:border-l-4! md:border-l-border! hover:border-primary!">',
    "coloured left border",
  ],
  // Importance comes before weight: an important colour beats a heavier neutral left colour.
  [
    "tsx",
    '<p className="hover:border-l-4 hover:border-l-border border-primary!">',
    "coloured left border",
  ],
  // A colour of a variant beats a neutral left colour of none: the stripe shows on hover.
  [
    "tsx",
    '<p className="border-l-4 border-l-border hover:border-primary">',
    "coloured left border",
  ],
  // What one branch of a class expression adds cannot take away what every branch draws.
  [
    "tsx",
    '<p className={cn("border-l-4 border-primary", c && "!border-l-0")} />',
    "coloured left border",
  ],
  [
    "tsx",
    '<p className={cn("border-l-4 border-primary", c || "!border-l-0")} />',
    "coloured left border",
  ],
  [
    "tsx",
    '<p className={cn("border-l-4 border-primary", c ?? "!border-l-0")} />',
    "coloured left border",
  ],
  [
    "tsx",
    '<p className={cn("border-l-4 border-primary", c ? "!border-l-0" : "")} />',
    "coloured left border",
  ],
  [
    "tsx",
    '<p className={c ? "border-l-4 border-primary" : "!border-l-0"} />',
    "coloured left border",
  ],
  [
    "tsx",
    '<p className={cn("border-l-4 border-primary", { "!border-l-0": on })} />',
    "coloured left border",
  ],
  [
    "tsx",
    '<p className={cn("border-l-4 border-primary", c && "[border:solid_var(--border)]")} />',
    "coloured left border",
  ],
  [
    "tsx",
    '<p className={cn("border-l-4 border-primary", c && "border-l-border")} />',
    "coloured left border",
  ],
  // An object or an array constant gives one of its values: its reset may be absent.
  [
    "tsx",
    'const EDGE = { off: "!border-l-0", on: "" };\n<p className={cn("border-l-4 border-primary", EDGE[state])} />;',
    "coloured left border",
  ],
  [
    "tsx",
    'const EDGES = ["!border-l-0", ""];\n<p className={cn("border-l-4 border-primary", EDGES[i])} />;',
    "coloured left border",
  ],
  // A lookup gives one of its values, written inline as through a constant.
  [
    "tsx",
    '<p className={cn("border-l-4 border-primary", ["!border-l-0", ""][i])} />',
    "coloured left border",
  ],
  // A property of an object constant is one of its values too.
  [
    "tsx",
    'const EDGE = { off: "!border-l-0", on: "" };\n<p className={cn("border-l-4 border-primary", EDGE.on)} />;',
    "coloured left border",
  ],
  // A name is sure only where it resolves to a `const` string in its scope: a `let` may change, and
  // an inner binding hides an outer one.
  [
    "tsx",
    'let edge = "!border-l-0";\nif (on) edge = "";\n<p className={cn("border-l-4 border-primary", edge)} />;',
    "coloured left border",
  ],
  [
    "tsx",
    'const edge = "!border-l-0";\nfunction Row({ edge }) {\n  return <p className={cn("border-l-4 border-primary", edge)} />;\n}',
    "coloured left border",
  ],
  // A property's name is no binding, another call's argument is one of its inputs, and a `const` in
  // another scope adds nothing.
  [
    "tsx",
    'const edge = "!border-l-0";\nfunction Row(props) {\n  return <p className={cn("border-l-4 border-primary", props.edge)} />;\n}',
    "coloured left border",
  ],
  [
    "tsx",
    'const edge = "!border-l-0";\n<p className={cn("border-l-4 border-primary", pick(state, edge))} />;',
    "coloured left border",
  ],
  [
    "tsx",
    'function f() {\n  const edge = "!border-l-0";\n}\n<p className={cn("border-l-4 border-primary", edge)} />;',
    "coloured left border",
  ],
  // A word glued to a substitution or a `+` operand, or returned by a function, is not sure; nor is
  // an attribute's own name.
  [
    "tsx",
    // biome-ignore lint/suspicious/noTemplateCurlyInString: the text is a control file's source, whose template the rule reads
    '<p className={cn("border-l-4 border-primary", `${hover ? "hover:" : ""}!border-l-0`)} />;',
    "coloured left border",
  ],
  [
    "tsx",
    '<p className={"border-l-4 border-primary " + mod + "!border-l-0"} />;',
    "coloured left border",
  ],
  [
    "tsx",
    // biome-ignore lint/suspicious/noTemplateCurlyInString: the text is a control file's source, whose template the rule reads
    'const OFF = "!border-l-0";\n<p className={cn("border-l-4 border-primary", `md:${OFF}`)} />;',
    "coloured left border",
  ],
  [
    "tsx",
    '<p className={cn("border-l-4 border-primary", () => "!border-l-0")} />;',
    "coloured left border",
  ],
  [
    "tsx",
    '<p className={cn("border-l-4 border-primary", tag`!border-l-0`)} />;',
    "coloured left border",
  ],
  [
    "tsx",
    'const className = "!border-l-0";\n<p className="border-l-4 border-primary" />;',
    "coloured left border",
  ],
  // A name of an object constant gives its keys, each added on a condition.
  [
    "tsx",
    'const EDGE = { "!border-l-0": on };\n<p className={cn("border-l-4 border-primary", EDGE)} />;',
    "coloured left border",
  ],
  // `border-inline` and its width set the left edge, and a right reset is not read, so a
  // `border-inline` rule counts as a left edge whether or not a right reset follows it.
  [
    "css",
    ".r { border-style: solid; border-inline-width: 4px; border-right-width: 0; border-color: var(--primary); }",
    "coloured left border",
  ],
  [
    "css",
    ".r { border-inline: 4px solid; border-right-width: 0; border-color: var(--primary); }",
    "coloured left border",
  ],
  ["tsx", '<p className="border-x-4 border-r-0 border-primary" />;', "coloured left border"],
  ["css", ".r { border-inline: 4px solid; border-color: var(--primary); }", "coloured left border"],
  ["css", ".r { border-inline-width: 4px; border-color: var(--primary); }", "coloured left border"],
  // A two- or three-value `border-width` gives the left edge the right edge's width. A reset of the
  // right edge is not read, as for `border-inline`, so where the top edge's width differs, that
  // width counts as the left edge's: a right reset would leave it to the left alone.
  [
    "tsx",
    '<p className="[border-width:0_4px] border-r-0 border-primary" />;',
    "coloured left border",
  ],
  [
    "css",
    ".r { border-style: solid; border-width: 0 4px; border-right-width: 0; border-color: var(--primary); }",
    "coloured left border",
  ],
  [
    "css",
    ".r { border-style: solid; border-width: 0 4px 0; border-right-width: 0; border-color: var(--primary); }",
    "coloured left border",
  ],
  // A `.jsx` file's names resolve too.
  [
    "jsx",
    'const ACCENT = "border-primary";\n<p className={cn("border-l-4 border-border", ACCENT)} />;',
    "coloured left border",
  ],
  ["tsx", "<h2>Title</h2>", "a heading's rank"],
  ["tsx", '<Text className="flex gap-2">x</Text>', "one run of text"],
  ["tsx", '<Text className={cn("md:grid", "truncate")}>x</Text>', "one run of text"],
  ["tsx", '<p className="break-all">', "no `break-all`"],
  ["css", ".x { word-break: break-all; }", "no `break-all`"],
  ["tsx", '<p className="mt-[13px]">', "spacing scale"],
  ["tsx", 'const GAP = "gap-x-[5px]";', "spacing scale"],
  ["tsx", '<p className="md:-mx-[3px]">', "spacing scale"],
  ["tsx", "<button>x</button>", "no `<button>`"],
  ["tsx", "<select />", "no `<button>`"],
  ["tsx", '<p className="border-l-2 border-border">', "one border wide"],
  ["tsx", '<p className="border-s-4 border-border">', "one border wide"],
  ["tsx", '<p className="border-l-[3px] border-border">', "one border wide"],
  ["tsx", '<input className="focus-visible:border-primary" />', "focus token"],
  ["tsx", "<div onKeyDown={go} />", "a key press"],
  ["ts", 'document.addEventListener("keydown", go);', "a key press"],
];

const ALLOWED: readonly AllowedControl[] = [
  ["tsx", '<Text className="truncate">x</Text>'],
  ["tsx", '<p className="flex break-words mt-3 gap-x-2 my-(--panel-inset) max-w-[280px]">'],
  ["tsx", '<p className="pb-[env(safe-area-inset-bottom)]">'],
  ["tsx", "<Heading>x</Heading>"],
  ["tsx", "<Button>x</Button>"],
  ["tsx", '<Row render={<button type="button" />} />'],
  ["tsx", '<p className="text-foreground bg-card border-border bg-card/50 hover:bg-muted">'],
  ["tsx", '<p className="rounded-md rounded-t-lg rounded-none">'],
  ["tsx", '<span className="size-2 rounded-full bg-primary">'],
  ["tsx", '<span className="size-2.5 rounded-full md:rounded-full">'],
  ["tsx", '<p className="rounded-none rounded-sm rounded-md rounded-lg rounded-xl rounded-t-md">'],
  ["tsx", '<span className="rounded-badge">'],
  ["css", ".x { border-radius: var(--radius-badge); }"],
  ["css", ".x { --tw-shadow: var(--shadow-popover); }"],
  ["tsx", '<input className="h-8 px-3" />'],
  ["tsx", '<input className="min-h-11" />'],
  ["tsx", '<input type="checkbox" className="size-4" />'],
  ["tsx", '<p className="text-danger text-right truncate font-mono tabular-nums capitalize">'],
  [
    "tsx",
    '<a className="outline-hidden focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">',
  ],
  ["tsx", '<div className="motion-safe:animate-spin motion-safe:transition-opacity">'],
  ["tsx", '<div className="motion-safe:transition-[opacity] motion-safe:transition-none">'],
  ["tsx", '<div className="z-raised focus:z-overlay">'],
  ["tsx", '<div className="!z-overlay">'],
  ["tsx", '<div className="!rounded-sm">'],
  ["tsx", '<div className="motion-safe:!transition-opacity">'],
  ["tsx", '<a className="outline-hidden focus-visible:outline-2 focus-visible:!outline-focus">'],
  [
    "tsx",
    '<div className="motion-safe:transition-opacity motion-safe:duration-popup md:motion-safe:duration-modal">',
  ],
  ["css", ".x { z-index: var(--layer-overlay); }"],
  ["css", "@theme { --color-brand-*: initial; }"],
  [
    "css",
    "@media (prefers-reduced-motion: no-preference) { .x { transition-property: opacity; transition-duration: var(--duration-modal); } }",
  ],
  ["tsx", '<a href="#b-r1">'],
  ["tsx", "<p style={{ top: 4, width: '50%' }} />"],
  // Keys a browser reads as setting nothing.
  ["tsx", "<p style={{ 'Box-Shadow': '0 0 1px red' }} />"],
  ["tsx", "<p style={{ '-Webkit-Transition': 'all 1s' }} />"],
  ["tsx", "el.style.setProperty('webkit-transition', 'all 1s');"],
  // A `style` member set to a string with no declaration is not an element's style.
  ["tsx", "opts.style = 'percent';"],
  ["tsx", "font.style = 'italic';"],
  ["tsx", "opts.style = pct ? 'percent' : 'decimal';"],
  ["tsx", "opts.style = fmtStyle;"],
  ["tsx", "font.style = s;"],
  ["tsx", "chart.options.style = { fontSize: 12 };"],
  ["tsx", "map.style = 'tiles://styles/x';"],
  ["tsx", "options.style = 'https://tiles.example/style.json';"],
  ["tsx", "opts.style = { label: 'a:b' };"],
  ["tsx", "opts.style = mode as 'a:b';"],
  ["tsx", "opts.style = fn<'a:b'>;"],
  // `cssText` is no CSS property: as a `setProperty` name, in any case, it sets nothing.
  ["tsx", "el.style.setProperty('cssText', 'color: red');"],
  ["tsx", "el.style.setProperty('csstext', 'color: red');"],
  ["tsx", "<p style={{ transformOrigin: 'top' }} />"],
  ["tsx", "el.style.transformOrigin = 'top';"],
  ["tsx", '<div className="motion-safe:scroll-smooth">'],
  ["css", ".x { scroll-behavior: auto; }"],
  ["css", "@media (prefers-reduced-motion: no-preference) { .x { animation: spin 1s; } }"],
  ["css", ":root { --input: color-mix(in srgb, var(--foreground) 48%, var(--background)); }"],
  // A custom property is read as one, whatever it names.
  ["css", ":root { --font-smoothing: auto; --text-wrap: balance; }"],
  // A wrap name under a prefix no browser gives it is no wrap property.
  ["css", ".x { -moz-text-wrap: balance; }"],
  // A key that only starts with a wrap name names no wrap property.
  ["tsx", "<p style={{ textWrapper: 'x' }} />"],
  ["tsx", "const styles = { textWrapper: 'px-2' };"],
  // A stylesheet answers upstream's markup, so it may set type; a class may not.
  ["css", ".x { font-size: 13px; font-weight: 500; }"],
  // A left edge in the neutral colour, a whole box in a colour, and a left edge of no width.
  ["tsx", '<p className="border-l border-border border-l-transparent">'],
  ["tsx", '<p className="border border-primary">'],
  ["tsx", '<p className="border-l-0 border-primary">'],
  // An important declaration beats a normal one for the same edge: `!border-l-0` takes the
  // width away, `!border-l-transparent` the colour, and `transparent !important` every colour.
  ["tsx", '<p className="border !border-l-0 border-primary">'],
  ["tsx", '<p className="border-l !border-l-0 border-primary">'],
  ["tsx", '<p className="border-l !border-l-transparent border-primary">'],
  ["css", ".row { border: 1px solid var(--primary); border-left-width: 0 !important; }"],
  ["css", ".a { border-left-width: 4px; border-color: transparent !important; }"],
  [
    "css",
    ".a { border-width: 0 0 0 4px; border-left-width: 0 !important; border-color: var(--primary); }",
  ],
  // Of two declarations of equal importance for one edge, the later wins: in a stylesheet by
  // its order, in a class list by Tailwind's (`border-color` before `border-left-color`).
  [
    "css",
    ".a { border-left-width: 4px !important; border-left-width: 0 !important; border-color: var(--primary); }",
  ],
  [
    "css",
    ".row { border-left-width: 4px; border-color: var(--primary); border-left-color: var(--border); }",
  ],
  ["tsx", '<p className="border-l !border-l-border !border-primary">'],
  [
    "css",
    ".a { border-left-width: 4px; border-color: var(--primary) !important; border-left-color: var(--border) !important; }",
  ],
  // A left shorthand's neutral colour, and a `border-color` whose left value is neutral.
  ["css", ".r { border-color: var(--primary); border-left: 4px solid var(--border); }"],
  ["css", ".r { border-left-width: 4px; border-color: var(--primary) var(--border); }"],
  // A left shorthand whose style is `none` or `hidden` gives the left edge no width.
  ["css", ".card { border: 1px solid var(--primary); border-left: none; }"],
  ["css", ".card { border: 1px solid var(--primary); border-left: 4px hidden; }"],
  [
    "tsx",
    '<p className="[border-width:0_0_0_4px] [border-color:var(--primary)_var(--primary)_var(--primary)_var(--border)]">',
  ],
  // A variant that names `group` gives no element a left edge of its own.
  ["tsx", '<p className="in-[.group]:!border-l-0">'],
  // A `border` shorthand that beats a left width gives every edge one width: Tailwind puts an
  // arbitrary `border` after its variant's utilities, and a stylesheet's later declaration wins.
  ["tsx", 'const ROW = "border-l [border:solid_var(--primary)]";'],
  ["css", ".a { border-left-width: 4px; border: 1px solid var(--primary); }"],
  [
    "css",
    ".a { border-left-width: 4px; border-left-color: var(--border); border: 1px solid var(--primary) !important; }",
  ],
  // Dividers between children, a coloured box whose left edge is neutral, a neutral shorthand.
  ["tsx", '<div className="flex divide-x border border-primary">'],
  ["tsx", '<div className="flex divide-y divide-primary border-l border-border">'],
  ["tsx", '<p className="border-l border-primary border-l-border">'],
  ["tsx", '<p className={cn("border-l", on && "border-border")} />'],
  ["css", ".row { border-left: 1px solid var(--border); }"],
  // A neutral left edge, half of an element's classes in a constant, the theme's width token in a
  // shorthand, a coloured whole box, and a neutral left colour of the width's own variant.
  ["tsx", '<p className="border-l border-border">'],
  ["tsx", 'const EDGE = "border-l";'],
  ["css", ".row { border-left: var(--border-width) solid var(--border); }"],
  ["css", ".box { border-width: var(--border-width); border-color: var(--primary); }"],
  ["tsx", '<p className="md:border-l md:border-l-border border-primary">'],
  // A tab parts a left shorthand's tokens, so its zero width is read.
  ["css", ".r { border-color: var(--primary); border-left: 0\tsolid; }"],
  // A later neutral box colour sets the left edge too, as CSS has it.
  [
    "css",
    ".r { border-left-width: 4px; border-color: var(--primary); border-color: var(--border); }",
  ],
  // A later one-value `border-width` gives every edge one width, as the `border` shorthand does.
  ["css", ".a { border-left-width: 4px; border-width: 1px; border-color: var(--primary); }"],
  ["css", ".a { border-left-width: 4px; border-width: 0; border-color: var(--primary); }"],
  // A left shorthand with no style draws no edge.
  ["css", ".r { border-color: var(--primary); border-left: 4px; }"],
  // A reset outside any condition counts.
  ["tsx", '<p className={cn("border-l border-primary", c && "pl-2", "!border-l-0")} />'],
  // A string constant gives all its words.
  ["tsx", 'const OFF = "!border-l-0";\n<p className={cn("border-l border-primary", OFF)} />;'],
  [
    "tsx",
    'const OFF = "!border-l-0" as const;\n<p className={cn("border-l border-primary", OFF)} />;',
  ],
  // An array that `cn()` takes whole gives every value.
  ["tsx", '<p className={cn(["border-l border-primary", "!border-l-0"])} />'],
  // A class call inside a class call adds what it holds.
  ["tsx", 'const OFF = "!border-l-0";\n<p className={cn("border-l border-primary", cn(OFF))} />;'],
  // Parentheses, `as`, `<T>`, `satisfies` and `!` add what they hold.
  ["tsx", '<p className={cn("border-l border-primary", ("!border-l-0"))} />;'],
  ["tsx", '<p className={cn("border-l border-primary", "!border-l-0" as const)} />;'],
  ["tsx", '<p className={cn("border-l border-primary", "!border-l-0" satisfies string)} />;'],
  ["ts", 'cn("border-l border-primary", <string>"!border-l-0");'],
  ["tsx", 'const OFF = "!border-l-0";\n<p className={cn("border-l border-primary", OFF!)} />;'],
  ["jsx", 'const OFF = "!border-l-0";\n<p className={cn("border-l border-primary", OFF)} />;'],
  // A left edge one border wide, and the children's edges `divide-x` draws.
  ["tsx", '<div className="divide-x border-l border-border">'],
];

/** Controls whose path decides: each file, its text, and the rules it breaks, none if allowed. */
const PLACED: readonly [string, string, readonly string[]][] = [
  ["src/features/inbox/fetch.tsx", 'fetch("/api/v1/inbox");', [RULES.network]],
  ["src/shell/socket.tsx", "new WebSocket(url);", [RULES.network]],
  ["src/parts/asks/events.tsx", "new window.EventSource(url);", [RULES.network]],
  ["src/shell/global-fetch.tsx", 'globalThis.fetch("/x");', [RULES.network]],
  ["src/shell/self-fetch.tsx", 'self.fetch("/x");', [RULES.network]],
  ["src/shell/window-window.tsx", 'globalThis.window.fetch("/x");', [RULES.network]],
  ["src/shell/keyed-fetch.tsx", 'window["fetch"]("/x");', [RULES.network]],
  ["src/shell/wrapped-key-fetch.tsx", 'window[("fetch" as const)]("/x");', [RULES.network]],
  ["src/shell/cast-fetch.ts", '(<any>window).fetch("/x");', [RULES.network]],
  ["src/data/inbox/fetch.ts", 'fetch("/api/v1/inbox");', []],
  ["src/upstream/fetch.ts", "new WebSocket(url);", []],
  [
    "src/shell/own-fetch.tsx",
    'const fetch = () => 1;\nfetch();\nclient.fetch("/x");',
    [RULES.network, RULES.network],
  ],
  [
    "src/shell/caught-fetch.tsx",
    "try {\n  go();\n} catch (fetch) {\n  log(fetch);\n}",
    [RULES.network, RULES.network],
  ],
  ["src/data/inbox/query.ts", "whoAmIQuery();", [RULES.session]],
  ["src/data/inbox/api.ts", "api.whoAmI();", [RULES.session]],
  ["src/data/inbox/key.ts", 'const key = ["whoami"];', [RULES.session]],
  [
    "src/data/inbox/alias.ts",
    'import { api as a } from "@/upstream/api";\na.whoAmI();',
    [RULES.session],
  ],
  ["src/data/inbox/taken.ts", "const { whoAmI } = api;\nwhoAmI();", [RULES.session, RULES.session]],
  ["src/data/inbox/keyed.ts", 'api["whoAmI"]();', [RULES.session]],
  ["src/data/session.ts", 'whoAmIQuery();\napi.whoAmI();\nconst key = ["whoami"];', []],
  ["src/shell/date.tsx", "new Intl.DateTimeFormat().format(at);", [RULES.format]],
  [
    "src/shell/locale.tsx",
    "at.toLocaleDateString();\nwindow.Intl.NumberFormat();",
    [RULES.format, RULES.format],
  ],
  ["src/shell/date-type.ts", "type Options = Intl.DateTimeFormatOptions;", []],
  ["src/shell/copy.tsx", 'navigator.clipboard.writeText("x");', [RULES.clipboard]],
  ["src/shell/copy-old.tsx", 'document.execCommand("copy");', [RULES.clipboard]],
  ["src/browser/clipboard.ts", 'navigator.clipboard.writeText("x");', []],
  ["src/shell/local.tsx", 'localStorage.getItem("k");', [RULES.storage]],
  ["src/stores/x.ts", 'window.localStorage.getItem("k");', []],
  ["src/stores.ts", 'window.localStorage.getItem("k");', [RULES.storage]],
  ["src/browser/storage.test-helper.ts", 'window.localStorage.getItem("k");', [RULES.storage]],
  ["src/shell/indexed.tsx", 'indexedDB.open("d");', [RULES.storage]],
  ["src/shell/session-storage.tsx", 'window.sessionStorage.setItem("k", "v");', [RULES.storage]],
  ["src/shell/global-storage.tsx", "globalThis.localStorage.clear();", [RULES.storage]],
  [
    "src/shell/view-storage.tsx",
    'document.defaultView?.localStorage.getItem("k");',
    [RULES.storage],
  ],
  ["src/shell/alias.tsx", 'const w = window;\nw.localStorage.getItem("k");', [RULES.globalAlias]],
  [
    "src/shell/default-alias.tsx",
    'function f(w = window) {\n  return w.fetch("/x");\n}',
    [RULES.globalAlias],
  ],
  [
    "src/shell/assigned-alias.tsx",
    'let w;\nw = window;\nw.localStorage.getItem("k");',
    [RULES.globalAlias],
  ],
  [
    "src/shell/taken-storage.tsx",
    'const { localStorage } = window;\nlocalStorage.getItem("k");',
    [RULES.globalAlias, RULES.storage, RULES.storage],
  ],
  ["src/shell/renamed-storage.tsx", "const { localStorage: kept } = self;", [RULES.globalAlias]],
  [
    "src/browser/unload.ts",
    'localStorage.getItem("k");\nwindow.addEventListener("beforeunload", ask);',
    [RULES.storage],
  ],
  [
    "src/browser/storage.ts",
    'window.localStorage.getItem("k");\nconfirm("?");\nalert("!");\nprompt("?");',
    [RULES.dialog, RULES.dialog, RULES.dialog],
  ],
  [
    "src/shell/dialogs.tsx",
    'confirm("?");\nalert("!");\nprompt("?");',
    [RULES.dialog, RULES.dialog, RULES.dialog],
  ],
  [
    "src/shell/window-dialogs.tsx",
    'window.confirm("?");\nwindow.alert("!");\nwindow.prompt("?");',
    [RULES.dialog, RULES.dialog, RULES.dialog],
  ],
  [
    "src/shell/global-dialogs.tsx",
    'globalThis.confirm("?");\nglobalThis.alert("!");\nglobalThis.prompt("?");',
    [RULES.dialog, RULES.dialog, RULES.dialog],
  ],
  [
    "src/shell/own-confirm.tsx",
    "function Menu({ confirm }) {\n  return confirm;\n}",
    [RULES.dialog, RULES.dialog],
  ],
  ["src/shell/confirm-member.tsx", "const out = { confirm: () => 1 };\nsignOut.confirm();", []],
  ["src/shell/unload.tsx", 'window.addEventListener("beforeunload", ask);', [RULES.unload]],
  ["src/shell/onunload.tsx", "window.onbeforeunload = ask;", [RULES.unload]],
  ["src/shell/bare-onunload.tsx", "onbeforeunload = ask;", [RULES.unload]],
  ["src/shell/frame-onunload.tsx", "frame.contentWindow.onbeforeunload = ask;", [RULES.unload]],
  // A record of styles: each value is a style object, and the record's own keys are not.
  [
    "src/features/x/tiles.tsx",
    "const tiles: Record<string, CSSProperties> = { content: { color: 'red' } };",
    [`a colour ${RULES.style}`],
  ],
  // A list row's height is one of the two row tokens, on the row and on each of its parts.
  ["src/shell/row-tall.tsx", '<ListRow className="h-[56px]" title="t" />;', [RULES.rowHeight]],
  [
    "src/shell/row-part.tsx",
    '<ListRow leading={<span className="h-14" />} title="t" />;\n<div className="h-14" />;',
    [RULES.rowHeight],
  ],
  ["src/features/x/row.tsx", '<span className="min-h-10" />;', [RULES.rowHeight]],
  [
    "src/shell/row-tokens.tsx",
    '<ListRow className="h-list-row-2" title="t" />;\n<GroupHeader className="h-list-row-1" />;',
    [],
  ],
];

const MAPS_UPSTREAM = {
  path: "src/features/x/x.tsx",
  text: 'export const page = { server: "upstream" };\n<p className="text-sky-700" />;',
};
const LINES = {
  path: "src/features/x/lines.tsx",
  text: `"${"✓".repeat(10)}";\n<p className="text-sky-700" />\n;`,
};

describe("design rules", () => {
  const placed = PLACED.map(([path, text]) => ({ path, text }));
  const { found, rulesOf } = controlTests("x", REFUSED, ALLOWED, [...placed, MAPS_UPSTREAM, LINES]);

  test("the app's own files keep them, the exempt files aside", async () => {
    expect(await designViolations(sourceFiles())).toEqual([]);
  });

  test("each exempt file still breaks a rule, so a rebuilt one leaves the list", async () => {
    // One compile per file: a compiled class can name another file's class as its source.
    const files = new Map(sourceFiles().map((file) => [file.path, file]));
    const clean: string[] = [];
    for (const path of Object.keys(EXEMPT)) {
      const file = files.get(path);
      if (file === undefined || (await designViolations([file], {})).length === 0) clean.push(path);
    }
    expect(clean).toEqual([]);
  });

  test("compiles each layer, fade and the disabled look to its theme token", async () => {
    const classes = [
      "z-raised",
      "z-overlay",
      "duration-popup",
      "duration-modal",
      "opacity-disabled",
    ];
    const compiled = (await compiledDeclarations(classes))
      .filter(({ property }) => ["z-index", "transition-duration", "opacity"].includes(property))
      .map(({ property, value }) => `${property}: ${value}`);
    expect(compiled.sort()).toEqual([
      "opacity: var(--disabled-opacity)",
      "transition-duration: var(--duration-modal)",
      "transition-duration: var(--duration-popup)",
      "z-index: var(--layer-overlay)",
      "z-index: var(--layer-raised)",
    ]);
  });

  test("takes corners, layers and fades from the theme alone: one the app declares is none", () => {
    const tokens = themeTokens(
      ":root { --radius: 8px; --radius-sm: calc(var(--radius) * 0.5); --layer-top: 10; --duration-quick: 150ms; }",
      ":root { --radius-card: 3px; --brand: var(--primary); --layer-app: 20; --duration-app: 1s; }"
    );
    expect([...tokens.radii]).toEqual(["--radius", "--radius-sm"]);
    expect([...tokens.radiusValues]).toEqual(["var(--radius)", "calc(var(--radius) * 0.5)"]);
    expect([...tokens.layers]).toEqual(["--layer-top"]);
    expect([...tokens.durations]).toEqual(["--duration-quick"]);
    expect(tokens.colours.has("--brand")).toBe(true);
  });

  // No class compiles into these blocks, so each checks one condition of the skip directly.
  test.each([
    [
      "z-index",
      "50",
      ["@layer properties", "@supports x", "*, ::before, ::after, ::backdrop"],
      "a layer names its theme token",
    ],
    ["--tw-ring-color", "red", ["@media x", "*, ::before, ::after, ::backdrop"], "focus"],
  ] as const)(
    "refuses a class's (fromClass) %s: %s in %j: not a --tw-* initial value on Tailwind's block",
    (property, value, context, rule) => {
      const problems = declarationProblems({ property, value, context }, themeTokens(""), {
        fromClass: true,
      });
      expect(problems.join("\n")).toContain(rule);
    }
  );

  test("a file is exempt only by the list: a file that says it maps upstream is checked", () => {
    expect(rulesOf(MAPS_UPSTREAM.path).join()).toContain("raw colour");
  });

  test("a class's violation names the line it is on, past multi-byte text", () => {
    const line = found().find(
      (violation) => violation.file === LINES.path && violation.text === "text-sky-700"
    )?.line;
    expect(line).toBe(2);
  });

  test.each(PLACED)("%s: %s", (path, _text, rules) => {
    expect(rulesOf(path)).toEqual([...rules]);
  });

  test("no test of a feature or a part mocks a module of the data layer", () => {
    expect(dataMocks(testFiles())).toEqual([]);
    const root = mkdtempSync(join(tmpdir(), "data-mocks-"));
    try {
      const write = (path: string, text: string) => {
        mkdirSync(dirname(join(root, path)), { recursive: true });
        writeFileSync(join(root, path), text);
      };
      write("src/features/inbox/list.test.tsx", 'mock.module("@/data/inbox/list", () => ({}));');
      write("src/parts/flags/flagged.test.tsx", 'mock.module("../../data/session", () => ({}));');
      write("src/data/inbox/list.test.ts", 'mock.module("@/data/session", () => ({}));');
      write("src/features/inbox/view.test.tsx", 'mock.module("react-router-dom", () => ({}));');
      write("src/features/inbox/list.tsx", 'mock.module("@/data/inbox/list", () => ({}));');
      expect(dataMocks(testFiles(root)).sort()).toEqual([
        "src/features/inbox/list.test.tsx",
        "src/parts/flags/flagged.test.tsx",
      ]);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});
