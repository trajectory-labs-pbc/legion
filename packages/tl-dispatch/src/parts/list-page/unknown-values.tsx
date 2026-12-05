import { Alert, AlertAction, AlertTitle } from "@legion/ui/ui/alert";
import { Button } from "@legion/ui/ui/button";
import type { ReactNode } from "react";

import { PageLink } from "@/navigation/page-link";
import type { PageSearchInput, RoutePath } from "@/navigation/page-route";

export function UnknownValues<Search extends string>({
  route,
  values,
  reset,
}: {
  route: RoutePath<string, Search>;
  values: readonly string[];
  reset: PageSearchInput<Search>;
}): ReactNode {
  return (
    <div className="px-3 pt-3">
      {/* A neutral notice: the attention colour is the needs-you mark's alone. */}
      <Alert size="compact">
        <AlertTitle>{`This address names ${values.join(", ")}, which Dispatch does not know.`}</AlertTitle>
        <AlertAction>
          <Button
            render={<PageLink page={route} replace search={reset} />}
            size="sm"
            variant="outline"
          >
            Reset view
          </Button>
        </AlertAction>
      </Alert>
    </div>
  );
}
