import { type ReactNode, useEffect } from "react";
import { MemoryRouter, parsePath, useNavigate } from "react-router-dom";

/** Filled, once the router mounts, with the move to another address, as a followed link does. */
export interface Move {
  to?: (path: string) => void;
}

/** A router held in memory at one address, in place of the app's `NavigationProvider`; `state` is
 *  what the page that moved here handed over. */
export function MemoryNavigationProvider({
  path,
  children,
  move,
  state,
}: {
  path: string;
  children: ReactNode;
  move?: Move;
  state?: unknown;
}) {
  return (
    <MemoryRouter initialEntries={[{ ...parsePath(path), state }]}>
      {move === undefined ? null : <Mover move={move} />}
      {children}
    </MemoryRouter>
  );
}

function Mover({ move }: { move: Move }) {
  const navigate = useNavigate();
  useEffect(() => {
    move.to = (path) => void navigate(path);
  }, [navigate, move]);
  return null;
}
