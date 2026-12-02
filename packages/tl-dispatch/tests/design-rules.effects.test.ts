import { describe } from "bun:test";
import { type AllowedControl, controlTests, type RefusedControl } from "./design-rows";

// A component's timer, listener, observer or subscription in a bare effect.
const REFUSED: readonly RefusedControl[] = [
  [
    "tsx",
    "function Page() {\n  useEffect(() => client.getQueryCache().subscribe(go), [client]);\n}",
    "rule 8",
  ],
  [
    "tsx",
    "const Page = memo(() => {\n  React.useLayoutEffect(() => {\n    const t = setTimeout(go, 9);\n    return () => clearTimeout(t);\n  });\n});",
    "rule 8",
  ],
  [
    "tsx",
    "export default function Page() {\n  useEffect(() => {\n    const o = new ResizeObserver(go);\n    return () => o.disconnect();\n  });\n}",
    "rule 8",
  ],
  [
    "tsx",
    'const Page = () => {\n  useEffect(() => {\n    window.addEventListener("focus", go);\n    return () => window.removeEventListener("focus", go);\n  });\n};',
    "rule 8",
  ],
  [
    "tsx",
    "const Page = (() => {\n  useEffect(() => {\n    const t = setTimeout(go, 9);\n    return () => clearTimeout(t);\n  });\n}) as FC;",
    "rule 8",
  ],
  [
    "tsx",
    "const Page = (() => {\n  useEffect(() => {\n    const t = setTimeout(go, 9);\n    return () => clearTimeout(t);\n  });\n}) satisfies FC;",
    "rule 8",
  ],
  [
    "tsx",
    "const Page = memo(() => {\n  useEffect(() => {\n    const t = setTimeout(go, 9);\n    return () => clearTimeout(t);\n  });\n}) as FC;",
    "rule 8",
  ],
  [
    "tsx",
    "const Page = memo(function inner() {\n  useEffect(() => {\n    const t = setTimeout(go, 9);\n    return () => clearTimeout(t);\n  });\n});",
    "rule 8",
  ],
  [
    "tsx",
    "export default function () {\n  useEffect(() => {\n    const t = setTimeout(go, 9);\n    return () => clearTimeout(t);\n  });\n}",
    "rule 8",
  ],
  [
    "tsx",
    "export default () => {\n  useEffect(() => {\n    const t = setTimeout(go, 9);\n    return () => clearTimeout(t);\n  });\n};",
    "rule 8",
  ],
  [
    "tsx",
    "export default memo(() => {\n  useEffect(() => {\n    const t = setTimeout(go, 9);\n    return () => clearTimeout(t);\n  });\n});",
    "rule 8",
  ],
  [
    "tsx",
    "function Page() {\n  useEffect(() => {\n    const t = setInterval(go, 9);\n    return () => clearInterval(t);\n  });\n}",
    "rule 8",
  ],
  [
    "tsx",
    "function Page() {\n  useEffect(() => {\n    const frame = requestAnimationFrame(go);\n    return () => cancelAnimationFrame(frame);\n  });\n}",
    "rule 8",
  ],
  [
    "tsx",
    "function Page() {\n  useEffect(() => {\n    observer.observe(node);\n    return () => observer.unobserve(node);\n  });\n}",
    "rule 8",
  ],
  [
    "tsx",
    "function Page() {\n  useEffect(() => {\n    const query = matchMedia(wide);\n    query.addListener(go);\n    return () => query.removeListener(go);\n  });\n}",
    "rule 8",
  ],
  [
    "tsx",
    "function Page() {\n  useEffect(() => {\n    const id = requestIdleCallback(go);\n    return () => cancelIdleCallback(id);\n  });\n}",
    "rule 8",
  ],
  [
    "tsx",
    "function Page() {\n  useInsertionEffect(() => {\n    const t = setTimeout(go, 9);\n    return () => clearTimeout(t);\n  });\n}",
    "rule 8",
  ],
];

const ALLOWED: readonly AllowedControl[] = [
  // A named hook may start a timer or a subscription in its effect; a component's effect may do
  // other work.
  [
    "tsx",
    "function useTick() {\n  useEffect(() => {\n    const t = setTimeout(go, 9);\n    return () => clearTimeout(t);\n  });\n}",
  ],
  [
    "tsx",
    "export default function useTick() {\n  useEffect(() => {\n    const t = setTimeout(go, 9);\n    return () => clearTimeout(t);\n  });\n}",
  ],
  [
    "tsx",
    "const useTick = memo(function inner() {\n  useEffect(() => {\n    const t = setTimeout(go, 9);\n    return () => clearTimeout(t);\n  });\n});",
  ],
  [
    "tsx",
    "const useCache = (client) =>\n  useEffect(() => client.getQueryCache().subscribe(go), [client]);",
  ],
  [
    "tsx",
    "function Page() {\n  useEffect(() => {\n    void client.prefetchQuery(query);\n  }, [client]);\n}",
  ],
];

describe("design rules on a component's effects", () => {
  controlTests("e", REFUSED, ALLOWED);
});
