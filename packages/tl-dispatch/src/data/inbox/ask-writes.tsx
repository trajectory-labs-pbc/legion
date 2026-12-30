import type { ReactNode } from "react";

import {
  AskAnswerWritesContext,
  AskAssignWritesProvider,
  AskClarificationWritesContext,
  AskDeclineWritesContext,
  AskHandOnWritesContext,
  AskReplyWritesContext,
  AskSnoozeWritesProvider,
  useAskHandOnWrites,
  useOutstandingAnswerWrites,
} from "@/upstream/logic/inbox";

/** One Inbox's ask writes, held by ask around its list and pane, as upstream's Inbox provides
 *  them: a pane's control throws outside them. A copy of its `InboxAskWrites`, because an import of
 *  that one would load upstream's whole Inbox page. */
export function InboxAskWrites({ children }: { children: ReactNode }): ReactNode {
  const handOns = useAskHandOnWrites();
  const answers = useOutstandingAnswerWrites();
  const declines = useOutstandingAnswerWrites();
  const clarifications = useOutstandingAnswerWrites();
  const replies = useOutstandingAnswerWrites();
  return (
    <AskSnoozeWritesProvider>
      <AskAssignWritesProvider>
        <AskHandOnWritesContext value={handOns}>
          <AskAnswerWritesContext value={answers}>
            <AskDeclineWritesContext value={declines}>
              <AskClarificationWritesContext value={clarifications}>
                <AskReplyWritesContext value={replies}>{children}</AskReplyWritesContext>
              </AskClarificationWritesContext>
            </AskDeclineWritesContext>
          </AskAnswerWritesContext>
        </AskHandOnWritesContext>
      </AskAssignWritesProvider>
    </AskSnoozeWritesProvider>
  );
}
