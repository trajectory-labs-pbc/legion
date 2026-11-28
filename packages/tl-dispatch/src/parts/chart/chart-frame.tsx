import { useEffect, useLayoutEffect, useRef, useState } from "react";

/** The theme tokens a chart that draws on a canvas may take its colours from. */
export type ChartToken =
  | "--chart-1"
  | "--chart-2"
  | "--chart-3"
  | "--chart-4"
  | "--chart-5"
  | "--success"
  | "--danger"
  | "--warning"
  | "--muted-foreground"
  | "--border"
  | "--card";

/** The token's value on the root now, as the canvas needs it. */
function tokenValue(token: ChartToken): string {
  return window.getComputedStyle(window.document.documentElement).getPropertyValue(token).trim();
}

function resolve<Name extends string>(
  config: Readonly<Record<Name, ChartToken>>
): ReadonlyMap<Name, string> {
  const values = new Map<Name, string>();
  for (const name in config) values.set(name, tokenValue(config[name]));
  return values;
}

/**
 * Each series' colour, read from its theme token, and read again when the scheme changes: the
 * system's setting, or the `dark` or `light` class on the root. A chart on a canvas draws these
 * values, where a chart in the page's own markup takes the token's class.
 */
export function useChartColors<Name extends string>(
  config: Readonly<Record<Name, ChartToken>>
): (name: Name) => string {
  const [colors, setColors] = useState(() => resolve(config));
  const latest = useRef(config);
  useLayoutEffect(() => {
    latest.current = config;
  });
  const signature = JSON.stringify(config);
  // `signature` stands in for `config`, which a caller may write anew on each render.
  useEffect(() => {
    const read = () => setColors(resolve(latest.current));
    read();
    const scheme = window.matchMedia("(prefers-color-scheme: dark)");
    scheme.addEventListener("change", read);
    const observer = new window.MutationObserver(read);
    observer.observe(window.document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });
    return () => {
      scheme.removeEventListener("change", read);
      observer.disconnect();
    };
  }, [signature]);
  return (name) => colors.get(name) ?? "";
}
