import type { ReactNode } from "react";
import { NotFound } from "./not-found";

/** The page at an address no route opens. It draws the view the machine login page also draws. */
export function NotFoundPage(): ReactNode {
  return <NotFound />;
}
