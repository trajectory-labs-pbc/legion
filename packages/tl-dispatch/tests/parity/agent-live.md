# Agent chat parity: upstream's live view against the prototype

The list was read from upstream's code and tests at the prototype's head `498750d4e`. Each row of a rebuilt region gets a test whose name starts with its id.

Summary: upstream's live view has 79 features here. The prototype has 26, has 17 partly, and is missing 36. What it has is mostly what upstream's own hooks give it for free (the stream, the keyed sends, the live-view registry). What it lacks is nearly everything a person does in the chat beyond typing a message and reading the answer.

Short names in the table:
- `AV/` is `dispatch/web/src/features/agent-view/`, and `CV/` is `dispatch/web/src/features/conversation/`.
- `ACP` is `AV/AgentConversationPage.tsx`; `ACP.test` is its test file; the number after a test file is the line of the test.
- `proto` is `tl-dispatch/src/`.

`scripts/check-parity.ts` holds this list to the tests. Each row is marked untested until a test whose name starts with its ID covers it; its note gives the prototype's state and upstream's source.

| Region | Rebuilt |
| --- | --- |
| Header | yes |
| Presence | yes |
| Transcript | yes |
| Composer | yes |
| Turn | yes |
| Reasoning | yes |
| Tool call | yes |
| Triggers | yes |
| Keys | yes |
| Settings | yes |
| Scroll | yes |
| Live views | yes |

| ID | Region | Item | Mark | Note |
| --- | --- | --- | --- | --- |
| LV-1 | Header | A way back to the Agents list | untested | Prototype: Has: the "Agents" breadcrumb. Upstream: `ACP:387`; `ACP.test:3081` |
| LV-2 | Header | The agent's name with its running-state mark, linking nowhere | untested | Prototype: Partly: the name as plain text, no state mark. Upstream: `ACP:392`; `ACP.test:487` |
| LV-3 | Header | The browser tab is named after the agent, by the view in front only | untested | Prototype: Missing. Upstream: `ACP:242`; `AV/MountedLiveViews.test:367` |
| LV-4 | Presence | Connection presence as a dot and words, with a title: Connecting to the session, Live, Not answering, Reconnecting, unavailable | untested | Prototype: Partly: a word only, plus "Working". Upstream: `ACP:75-90,395`; `ACP.test:1302` |
| LV-5 | Presence | "Not in the session list" once the registry drops a session the view saw listed | untested | Prototype: Missing. Upstream: `ACP:114,255`; `ACP.test:2047` |
| LV-6 | Presence | Unresponsive note with when the session was last seen; never "Live" beside it | untested | Prototype: Missing. Upstream: `ACP:425`; `ACP.test:1976,2100` |
| LV-7 | Presence | The session list's own read state: loading, refilling, listener unreachable | untested | Prototype: Missing. Upstream: `ACP:409-419`; `ACP.test:1200` |
| LV-8 | Header | Pin and unpin the agent; the rail lists it | untested | Prototype: Missing. Upstream: `ACP:431`; `ACP.test:2997,3021` |
| LV-9 | Transcript | "Could not load your messages with this session" when the stored read fails | untested | Prototype: Missing. Upstream: `ACP:438` |
| LV-10 | Transcript | "This Dispatch cannot reach the session's conversation" when the stream is refused | untested | Prototype: Partly: the header says "Conversation unavailable". Upstream: `ACP:443`; `ACP.test:1365` |
| LV-11 | Composer | A warning that the session advertises no delivery mode, and why |  | Prototype: Has: a notice above the box, said only of a session a current list holds (`proto/data/agent-conversation.ts`, `deliveryChoice`). Upstream: `ACP:449`, `CV/delivery.ts:90`; `ACP.test:1159` |
| LV-12 | Transcript | The empty slot says why it is empty: not answering, missed heartbeats, left the list, or nothing yet | untested | Prototype: Partly: always "Nothing yet", also while it connects. Upstream: `ACP:126-199`; `ACP.test:1863,2184` |
| LV-13 | Transcript | A line above the turns while the session is silent, by the relay's word, the registry's, or both; kept through a reconnect | untested | Prototype: Missing. Upstream: `AV/AgentThread.tsx:552`; `ACP.test:1884,1934,2158` |
| LV-14 | Transcript | Streamed turns: the newest snapshot of each wins, ordered by the session's clock | untested | Prototype: Has, through upstream's `useAgentStream`. Upstream: `AV/conversation.ts:207`; `AV/conversation.test:50,60` |
| LV-15 | Transcript | A frame this build cannot draw is dropped, not thrown | untested | Prototype: Has, through the same hook. Upstream: `AV/conversation.ts:136`; `AV/conversation.test:129` |
| LV-16 | Transcript | Stored Dispatch messages interleaved with the stream by time; two in one millisecond keep their order | untested | Prototype: Partly: interleaved by millisecond only. Upstream: `AV/AgentRuntimeThread.tsx:186-220`; `ACP.test:375,505` |
| LV-17 | Turn | The reader's own message as a bubble at the right | untested | Prototype: Has. Upstream: `AV/AgentThread.tsx:199` |
| LV-18 | Turn | Someone else's message to the session on the left, with its author and issue key | untested | Prototype: Missing: drawn as the reader's own bubble; the author is only in `aria-label` (`proto/parts/conversation/message.tsx:38`). Upstream: `AV/AgentThread.tsx:183-197`; `ACP.test:427` |
| LV-19 | Turn | The session's reply through Dispatch as a card labelled "Reply via Dispatch" | untested | Prototype: Partly: an ordinary agent turn, unlabelled. Upstream: `AV/AgentThread.tsx:230`; `ACP.test:375` |
| LV-20 | Turn | A message the session took as its own turn shows once, and only when the turn says what the person wrote | untested | Prototype: Partly: deduped by the tag alone, so a forged tag hides the stored copy (`proto/data/agent-conversation.ts:135`). Upstream: `AV/conversation.ts:514,546`; `ACP.test:551,594,695,719` |
| LV-21 | Turn | A `!command` report takes over the person's message, and the session's repeat of it is not drawn | untested | Prototype: Missing: the repeat shows. Upstream: `AV/AgentRuntimeThread.tsx:65,175`; `ACP.test:623,657` |
| LV-22 | Turn | A picture in a person's message shows once; the stream's `[image]` line is accounted for | untested | Prototype: Partly: pictures draw through upstream's Markdown; no placeholder rule. Upstream: `AV/conversation.ts:441-531`; `ACP.test:783,830` |
| LV-23 | Turn | Edited mark, and a deleted line in place of a deleted message | untested | Prototype: Missing: a deleted message is an empty bubble. Upstream: `AV/AgentThread.tsx:149-165`; `ACP.test:2951` |
| LV-24 | Turn | The model that wrote a turn, above it | untested | Prototype: Missing. Upstream: `AV/AgentThread.tsx:251`; `ACP.test:1262` |
| LV-25 | Turn | "writing…" on a turn still streaming | untested | Prototype: Partly: the header says "Working"; nothing on the turn. Upstream: `AV/AgentThread.tsx:260`; `AV/conversation.test:105` |
| LV-26 | Turn | Markdown formats as it streams, once per frame; a single newline is a line break | untested | Prototype: Partly: Markdown, with no line-break rule and a parse per delta. Upstream: `AV/AgentThread.tsx:120`, `AV/useFrameCoalesced.ts` |
| LV-27 | Reasoning | Reasoning drawn, muted and italic |  | Prototype: Has: a `Reasoning` step on the turn's trace, open while it is written, then Thought; muted and italic (`proto/parts/conversation/reasoning.tsx`). Upstream: `AV/AgentThread.tsx:124` |
| LV-28 | Tool call | A tool call folded by default: its name and running, done or failed; it opens to its arguments and result |  | Prototype: Has: a `Tool` step on the turn's trace, folded, its title saying what ran (`proto/parts/conversation/tool.tsx`). Upstream: `AV/AgentThread.tsx:68-106`; `AV/conversation.test:68` |
| LV-29 | Tool call | A failed call is marked |  | Prototype: Has: Failed to run in the title, and the line's error mark. Upstream: `AV/AgentThread.tsx:74,84` |
| LV-30 | Tool call | "(no arguments)" for a call with none |  | Prototype: Has. Upstream: `AV/AgentThread.tsx:96` |
| LV-31 | Composer | A message box that grows, Enter sends, a Send button | untested | Prototype: Has. Upstream: `AV/AgentThread.tsx:633-656`; `ACP.test:2517` |
| LV-32 | Composer | Send works while the session is mid-turn | untested | Prototype: Has. Upstream: `ACP.test:2490,2517` |
| LV-33 | Composer | With an empty box, a press on Send is refused and says "Type a message first." | untested | Prototype: Partly: Send is greyed, with no reason. Upstream: `AV/AgentThread.tsx:514-522`; `ACP.test:2546,3242` |
| LV-34 | Composer | The placeholder names the agent, the delivery mode and "/ for commands" | untested | Prototype: Partly: "Message <name> — delivered as <mode>…", without "/ for commands". Upstream: `ACP:483-487` |
| LV-35 | Composer | The draft stays with its session, across a move to another and a sleep | untested | Prototype: Has (`proto/data/agent-conversation.ts:206`). Upstream: `AV/AgentRuntimeThread.tsx:264`; `ACP.test:2773,2793` |
| LV-36 | Composer | Delivery mode picker: Send, Aside, BTW, narrowed to what the session takes |  | Prototype: Has: a menu in the composer's foot row (`proto/parts/conversation/delivery-mode-picker.tsx`). Upstream: `ACP:204-215,510`; `ACP.test:865,2897` |
| LV-37 | Composer | Each press is its own keyed write, sent behind the earlier ones; leaving the view leaves it being tried | untested | Prototype: Has, through upstream's hook. Upstream: `CV/useSessionSends.ts`; `ACP.test:935,976,1028,2703` |
| LV-38 | Turn | A message not yet made shows as "Your message" with its state: Waiting to send, Sending…, Still sending |  | Prototype: Partly: a bubble with upstream's state words (Waiting to send, Sending…, Still sending), without the "Your message" label. Upstream: `CV/PendingSendTurn.tsx`; `ACP.test:1028,2628` |
| LV-39 | Turn | A refused send says why, with Retry and Discard |  | Prototype: Has: the reason under the message, with Retry and Discard (`proto/data/held-send.ts`, `proto/parts/conversation/pending-send-line.tsx`). Upstream: `CV/PendingSendTurn.tsx:54-74`; `ACP.test:1091,2600` |
| LV-40 | Turn | A late send offers Stop trying |  | Prototype: Has: Stop trying, then Stopping… that takes no press. Upstream: `CV/PendingSendTurn.tsx:109`; `ACP.test:1126` |
| LV-41 | Turn | A waiting send offers Discard, and says when it waits on a sign-out in another tab |  | Prototype: Has. Upstream: `CV/PendingSendTurn.tsx:76-103` |
| LV-42 | Composer | A hint line under the box: how to open the pickers and who a pick tells | untested | Prototype: Missing. Upstream: `AV/AgentThread.tsx:671`; `AV/AgentThread.refs.test:498` |
| LV-43 | Triggers | `/` lists the session's own commands, filtered as typed, 50 at most, each description whole | untested | Prototype: Missing. Upstream: `AV/AgentThread.tsx:331-430`; `ACP.test:1507,1595,1750` |
| LV-44 | Triggers | `/` opens at the start, after a space or a line break, never inside a word | untested | Prototype: Missing. Upstream: `AV/AgentThread.tsx:291`; `ACP.test:1690` |
| LV-45 | Triggers | A pick writes `/name` at the start of a message and the bare name inside a sentence | untested | Prototype: Missing. Upstream: `AV/AgentThread.tsx:317`; `ACP.test:1530,1709` |
| LV-46 | Triggers | Commands only the terminal runs are listed last, marked "terminal only" | untested | Prototype: Missing. Upstream: `AV/AgentThread.tsx:344,384` |
| LV-47 | Triggers | No command list in BTW, or for a session that sent none | untested | Prototype: Missing. Upstream: `ACP:295`; `ACP.test:1611` |
| LV-48 | Triggers | `[[`, `@` and `#` open the reference picker over every kind | untested | Prototype: Missing. Upstream: `AV/ReferenceTriggers.tsx`; `AV/AgentThread.refs.test:219,246` |
| LV-49 | Triggers | A row's parts open in the picker: an issue's blocks, an agent's documents | untested | Prototype: Missing. Upstream: `AV/ReferenceTriggers.tsx:295`; `AV/AgentThread.refs.test:269,381,437` |
| LV-50 | Triggers | A picked agent is written as a mention; in a link's address, as a bare address | untested | Prototype: Missing. Upstream: `AV/ReferenceTriggers.tsx:279`; `AV/AgentThread.refs.test:498,539` |
| LV-51 | Keys | In an open list: arrows move, Enter takes the row, Escape closes, ArrowRight and ArrowLeft open and close parts; safe during an input-method composition | untested | Prototype: Missing. Upstream: `AV/AgentThread.tsx:363`; `ACP.test:1557`; `AV/AgentThread.refs.test:293,332,358,419,474` |
| LV-52 | Settings | The session's model and thinking level under the box, as its settings frame reports them | untested | Prototype: Missing. Upstream: `AV/SessionSettings.tsx:147`; `ACP.test:1837` |
| LV-53 | Settings | A model picker, grouped by provider, and a thinking-level picker; a pick sends `/model` or `/effort` | untested | Prototype: Missing. Upstream: `AV/SessionSettings.tsx:238-329`, `AV/use-session-switch.ts:33`; `ACP.test:2215` |
| LV-54 | Settings | While a switch waits, the pickers and Send hold, and the placeholder says so | untested | Prototype: Missing. Upstream: `ACP:363,484`; `ACP.test:2252,2815` |
| LV-55 | Settings | A line on the latest switch: the session's reply, its refusal, or no answer after 30 s | untested | Prototype: Missing. Upstream: `AV/use-session-switch.ts:132-150`; `AV/use-session-switch.test:98-232` |
| LV-56 | Settings | A notice saying why a session offers no picker | untested | Prototype: Missing. Upstream: `AV/conversation.ts:386`; `AV/conversation.test:794-851` |
| LV-57 | Settings | A refused or stopped switch says so above the thread | untested | Prototype: Missing. Upstream: `ACP:454`; `ACP.test:2327,2359,2383` |
| LV-58 | Keys | Picker keys: arrows step, Enter picks, leaving drops the step | untested | Prototype: Missing. Upstream: `AV/SessionSettings.tsx:87`; `AV/SessionSettings.test:213-384` |
| LV-59 | Composer | The machine the session runs on, in the row under the box | untested | Prototype: Missing. Upstream: `ACP:538`; `ACP.test:3102` |
| LV-60 | Composer | The session's working directory, in that row | untested | Prototype: Missing. Upstream: `ACP:549`; `ACP.test:3102` |
| LV-61 | Composer | "Not in the live session list — it may have ended", in that row | untested | Prototype: Missing. Upstream: `ACP:528`; `ACP.test:1200` |
| LV-62 | Settings | Context ring: how full the window is, with a panel of the tokens, the window and a warning from 80% | untested | Prototype: Missing. Upstream: `dispatch/web/src/components/ContextRing.tsx`; `ACP.test:3126-3188` |
| LV-63 | Composer | A `?` help panel: what `!` does, where `/` runs, what is kept; Escape or a press outside closes it | untested | Prototype: Missing. Upstream: `AV/MessageBoxHelp.tsx`; `AV/MessageBoxHelp.test:17,48,68` |
| LV-64 | Composer | `!` at the start runs the rest as a shell command in the session | untested | Prototype: Partly: the text goes as typed, so the session runs it; nothing says so, and its report doubles (LV-21). Upstream: `AV/MessageBoxHelp.tsx:67`, `AV/AgentRuntimeThread.tsx:52` |
| LV-65 | Scroll | The view follows the live end while the reader is there | untested | Prototype: Has. Upstream: `AV/use-live-follow.ts`; `AV/use-live-follow.test:261,273` |
| LV-66 | Scroll | A scroll back stops the following, also while a turn streams | untested | Prototype: Has. Upstream: `AV/use-live-follow.test:287,472` |
| LV-67 | Scroll | "Jump to latest" with a count of the new turns | untested | Prototype: Partly: the button, with no count. Upstream: `AV/AgentThread.tsx:600-609`; `AV/use-live-follow.test:328,370` |
| LV-68 | Scroll | The reader's own send takes them back to the live end | untested | Prototype: Missing. Upstream: `ACP:321`; `AV/use-live-follow.test:388` |
| LV-69 | Scroll | The reader's place is kept when the transcript rebuilds from a replay (a reconnect, a rotation) | untested | Prototype: Missing. Upstream: `AV/use-live-follow.ts:274`; `AV/use-live-follow.test:413-558` |
| LV-70 | Scroll | The reader's place is kept across leaving the view and coming back, a sleep included | untested | Prototype: Partly: kept while the view lingers; after a sleep it opens at the end. Upstream: `AV/live-views.ts:188`; `AV/use-live-follow.test:585,609,645` |
| LV-71 | Scroll | Floating notices keep clear of the composer and of Jump to latest | untested | Prototype: Missing. Upstream: `AV/AgentThread.tsx:534-537` |
| LV-72 | Live views | A view outlives its route: one in front, one lingering 30 s, the rest asleep | untested | Prototype: Has (`proto/shell/live-views.tsx`, on upstream's registry). Upstream: `AV/MountedLiveViews.tsx`; `AV/live-views.test:25-73` |
| LV-73 | Live views | Coming back to a lingering view costs no new watch | untested | Prototype: Has. Upstream: `AV/MountedLiveViews.test:284` |
| LV-74 | Live views | Only the view in front marks replies read, and a failed read mark is retried | untested | Prototype: Has. Upstream: `ACP:311`; `ACP.test:375,406`; `AV/MountedLiveViews.test:328` |
| LV-75 | Live views | A view that throws takes only itself down | untested | Prototype: Has. Upstream: `AV/MountedLiveViews.test:392` |
| LV-76 | Live views | A conversation that cannot be drawn costs the thread only: the header and the composer stay | untested | Prototype: Partly: one boundary around the whole view. Upstream: `AV/AgentConversationPage.boundary.test:94`, `AV/AgentThread.tsx:540` |
| LV-77 | Live views | An unsent draft, or a pin, keeps a sleeping view's entry | untested | Prototype: Has, through the registry. Upstream: `AV/live-views.test:103,122` |
| LV-78 | Live views | The rail's row says live, live 30s or asleep | untested | Prototype: Has, on the sidebar's pinned row. Upstream: `AV/live-views.ts:143` |
| LV-79 | Live views | The stream connects, goes live on the session's answer and reconnects; two views share one socket | untested | Prototype: Has, through upstream's hook. Upstream: `AV/useAgentStream.ts`; `ACP.test:1302,1405` |

## What upstream's live view does not have

Three of the examples to check are not upstream features, so they are no gap:
- **Copy.** Upstream's live view has no copy control. The prototype adds Copy ID and Copy title in its bar.
- **Edit or delete of a turn.** Upstream offers neither here. It only marks a stored message its author edited or deleted elsewhere (LV-23).
- **Pictures.** Upstream's live composer takes no paste or upload. It only draws the pictures a person's message already holds (LV-22).

The prototype also shows a time on each turn, which upstream does not.

## The missing features that matter most to a person

1. **A failed message is a dead end** (LV-39, LV-40, LV-41). A refused send shows "Not sent" with no reason and no Retry or Discard; a late one cannot be stopped.
2. **No delivery mode** (LV-36, LV-11). A person cannot choose Send, Aside or BTW, and is not told when the session takes no message at all.
3. **No `/` commands** (LV-43 to LV-47). The session's commands and skills cannot be found from the box.
4. **No reference pickers** (LV-48 to LV-51, LV-42). `[[`, `@` and `#` do nothing, so an issue, a document or an agent cannot be named by picking.
5. **No model or thinking-level switch, and neither is shown** (LV-52 to LV-58).
6. **A silent session looks like a quiet one** (LV-5, LV-6, LV-12, LV-13). The view says "Nothing yet" for a session that has ended, missed its heartbeats or cannot stream.
7. **Who said what is lost** (LV-18, LV-19, LV-23). Another person's or agent's message is drawn as the reader's own; a Dispatch reply is unlabelled; a deleted message is an empty bubble.
8. **No per-turn model, no "writing…" on the turn** (LV-24, LV-25).
9. **No context ring** (LV-62): nothing says how full the session's window is.
10. **Scroll loses the reader** (LV-67 to LV-70): no count of new turns, no return to the end after a send, and the place is lost on a reconnect or a sleep.
11. **No pin, and the tab is not named** (LV-8, LV-3).
12. **Nothing says where the session runs** (LV-59, LV-60), and there is no help for `!` and `/` (LV-63).

Two more are about what the transcript may be trusted for, not about a control: a `!` command's report shows twice (LV-21), and a streamed turn with a forged tag can hide a person's stored message (LV-20).
