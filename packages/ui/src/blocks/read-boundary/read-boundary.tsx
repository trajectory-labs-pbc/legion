import type { ReactNode } from "react";

type ReadState = "loading" | "failed" | "empty" | "ready";

function ReadBoundary({
  state,
  loading,
  failed,
  empty,
  children,
}: {
  state: ReadState;
  loading: ReactNode;
  failed: ReactNode;
  empty: ReactNode;
  children: ReactNode;
}) {
  const shown = { loading, failed, empty, ready: children }[state];
  return (
    <div className="contents" data-slot="read-boundary" data-state={state}>
      {shown}
    </div>
  );
}

export { ReadBoundary, type ReadState };
