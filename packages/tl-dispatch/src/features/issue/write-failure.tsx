import { Text } from "@legion/ui/components/text";
import { Button } from "@legion/ui/ui/button";
import type { ReactNode } from "react";

import type { FieldFailure } from "@/data/issue/writes";

/** Why a field was not saved, beside the field, which keeps what the reader wrote. */
export function WriteFailure({ failure }: { failure: FieldFailure | undefined }): ReactNode {
  if (failure === undefined) return null;
  return (
    <div className="flex flex-wrap items-center gap-2" role="alert">
      <Text className="text-danger">{failure.text}</Text>
      {failure.retry === undefined ? null : (
        <Button onClick={failure.retry} size="sm" variant="outline">
          Retry
        </Button>
      )}
    </div>
  );
}
