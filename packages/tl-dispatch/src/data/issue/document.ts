import { type DocumentToolbar, pendingNotice } from "@/upstream/logic/document";

export type { DocumentToolbar };

/** Whether a document's edits are not reaching Dispatch, which its reader must know. A document that
 *  is connected, or connecting with nothing to send, says nothing. */
export const isUnsettled = ({ connection, pending }: DocumentToolbar): boolean =>
  connection === "offline" ||
  connection === "failed" ||
  pendingNotice(connection, pending) !== undefined;
