import type { ReactNode } from "react";

import { writeClipboard } from "@/browser/clipboard";
import { ErrorIcon } from "@/commands/icons";
import { raiseToast } from "./toasts";

/** A copy: the text, and the copy toast's line and icon once it is copied. */
interface CopyRequest {
  readonly text: string;
  readonly title: string;
  readonly icon: ReactNode;
}

/** Copies `text` and raises the copy toast, which has no action. A clipboard that refuses raises
 *  "Could not copy" with Retry (TO3). The app's copies go through here (VA5). */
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
