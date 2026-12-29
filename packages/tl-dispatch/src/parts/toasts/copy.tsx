import type { ReactNode } from "react";

import { writeClipboard } from "@/browser/clipboard";
import { ErrorIcon } from "@/commands/icons";
import { raiseToast } from "./toasts";

interface CopyRequest {
  readonly text: string;
  readonly title: string;
  readonly icon: ReactNode;
}

export async function copyWithToast(request: CopyRequest): Promise<void> {
  if (await writeClipboard(request.text)) {
    raiseToast({ title: request.title, icon: request.icon });
    return;
  }
  raiseToast({
    title: "Could not copy",
    failure: true,
    icon: <ErrorIcon />,
    action: { label: "Retry", run: () => void copyWithToast(request) },
  });
}
