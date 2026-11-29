# Agent chat parity: upstream's live view against the prototype

The list was read from upstream's code and tests at the prototype's head `498750d4e`. Each row of a rebuilt region gets a test whose name starts with its id.

Summary: upstream's live view has 79 features here. The prototype has 49, has 4 partly, and is missing 26. What it has is mostly what upstream's own hooks give it for free (the stream, the keyed sends, the live-view registry). What it lacks is nearly everything a person does in the chat beyond typing a message and reading the answer.

Short names in the table:
- `AV/` is `dispatch/web/src/features/agent-view/`, and `CV/` is `dispatch/web/src/features/conversation/`.
- `ACP` is `AV/AgentConversationPage.tsx`; `ACP.test` is its test file; the number after a test file is the line of the test.
- `proto` is `tl-dispatch/src/`.

## Features

| Id | Area | Feature | Upstream file and test | Prototype |
| --- | --- | --- | --- | --- |
| LV-1 | header | A way back to the Agents list | `ACP:387`; `ACP.test:3081` | Has: the "Agents" breadcrumb |
| LV-2 | header | The agent's name with its running-state mark, linking nowhere | `ACP:392`; `ACP.test:487` | Has: the name in the title, with a mark by upstream's registry rule (`useAgentRegistry`) in upstream's words, linking nowhere |
| LV-3 | header | The browser tab is named after the agent, by the view in front only | `ACP:242`; `AV/MountedLiveViews.test:367` | Has: upstream's `useDocumentTitle`, by the view in front only |
| LV-4 | presence | Connection presence as a dot and words, with a title: Connecting to the session, Live, Not answering, Reconnecting, unavailable | `ACP:75-90,395`; `ACP.test:1302` | Has: a dot and upstream's words in the header, titled with the connection |
| LV-5 | presence | "Not in the session list" once the registry drops a session the view saw listed | `ACP:114,255`; `ACP.test:2047` | Has: "Not in the session list", titled with what the list shows, once the view saw it listed |
| LV-6 | presence | Unresponsive note with when the session was last seen; never "Live" beside it | `ACP:425`; `ACP.test:1976,2100` | Has: "Unresponsive · seen <time>" with upstream's title, and no Live beside it |
| LV-7 | presence | The session list's own read state: loading, refilling, listener unreachable | `ACP:409-419`; `ACP.test:1200` | Has: refilling, loading and listener-unreachable notes in the header |
| LV-8 | header | Pin and unpin the agent; the rail lists it | `ACP:431`; `ACP.test:2997,3021` | Has: upstream's pin (`useAgentPinWrite`), from the header; the rail lists it |
| LV-9 | transcript | "Could not load your messages with this session" when the stored read fails | `ACP:438` | Has: the line above the turns |
| LV-10 | transcript | "This Dispatch cannot reach the session's conversation" when the stream is refused | `ACP:443`; `ACP.test:1365` | Has: the line above the turns, and the header's presence |
| LV-11 | composer | A warning that the session advertises no delivery mode, and why | `ACP:449`, `CV/delivery.ts:90`; `ACP.test:1159` | Missing |
| LV-12 | transcript | The empty slot says why it is empty: not answering, missed heartbeats, left the list, or nothing yet | `ACP:126-199`; `ACP.test:1863,2184` | Has: the empty slot says the relay's word, the list's, or nothing yet; still turns only while it connects with nothing said |
| LV-13 | transcript | A line above the turns while the session is silent, by the relay's word, the registry's, or both; kept through a reconnect | `AV/AgentThread.tsx:552`; `ACP.test:1884,1934,2158` | Has: the line above the turns, outside the scroller, kept through a reconnect |
| LV-14 | transcript | Streamed turns: the newest snapshot of each wins, ordered by the session's clock | `AV/conversation.ts:207`; `AV/conversation.test:50,60` | Has, through upstream's `useAgentStream` |
| LV-15 | transcript | A frame this build cannot draw is dropped, not thrown | `AV/conversation.ts:136`; `AV/conversation.test:129` | Has, through the same hook |
| LV-16 | transcript | Stored Dispatch messages interleaved with the stream by time; two in one millisecond keep their order | `AV/AgentRuntimeThread.tsx:186-220`; `ACP.test:375,505` | Has: stored messages in Dispatch's microsecond order, merged stably with the stream by millisecond |
| LV-17 | turn | The reader's own message as a bubble at the right | `AV/AgentThread.tsx:199` | Has |
| LV-18 | turn | Someone else's message to the session on the left, with its author and issue key | `AV/AgentThread.tsx:183-197`; `ACP.test:427` | Has: a framed card at the left, its author and issue key at its head |
| LV-19 | turn | The session's reply through Dispatch as a card labelled "Reply via Dispatch" | `AV/AgentThread.tsx:230`; `ACP.test:375` | Has: a framed agent turn labelled "Reply via Dispatch" |
| LV-20 | turn | A message the session took as its own turn shows once, and only when the turn says what the person wrote | `AV/conversation.ts:514,546`; `ACP.test:551,594,695,719` | Has: upstream's rule through the seam; only a person's message, and only a turn that says it or reports their `!` line |
| LV-21 | turn | A `!command` report takes over the person's message, and the session's repeat of it is not drawn | `AV/AgentRuntimeThread.tsx:65,175`; `ACP.test:623,657` | Has: the report takes over the message and the session's repeat is dropped |
| LV-22 | turn | A picture in a person's message shows once; the stream's `[image]` line is accounted for | `AV/conversation.ts:441-531`; `ACP.test:783,830` | Has: upstream's `turnSaysBody` accounts for the `[image]` line, and one picture more shows beside it |
| LV-23 | turn | Edited mark, and a deleted line in place of a deleted message | `AV/AgentThread.tsx:149-165`; `ACP.test:2951` | Has: "edited" on the turn's line, and "Deleted by <name> · <time>" in place of the text |
| LV-24 | turn | The model that wrote a turn, above it | `AV/AgentThread.tsx:251`; `ACP.test:1262` | Has: the model on the turn's line, cut to it and whole in a tooltip |
| LV-25 | turn | "writing…" on a turn still streaming | `AV/AgentThread.tsx:260`; `AV/conversation.test:105` | Has: "writing…" on the turn's line while it streams |
| LV-26 | turn | Markdown formats as it streams, once per frame; a single newline is a line break | `AV/AgentThread.tsx:120`, `AV/useFrameCoalesced.ts` | Has: a single newline is a line break, and the text is read once per frame by upstream's `useFrameCoalesced` |
| LV-27 | reasoning | Reasoning drawn, muted and italic | `AV/AgentThread.tsx:124` | Has: a `Reasoning` step on the turn's trace, open while it is written, then Thought; muted and italic (`proto/parts/conversation/reasoning.tsx`) |
| LV-28 | tool call | A tool call folded by default: its name and running, done or failed; it opens to its arguments and result | `AV/AgentThread.tsx:68-106`; `AV/conversation.test:68` | Has: a `Tool` step on the turn's trace, folded, its title saying what ran (`proto/parts/conversation/tool.tsx`) |
| LV-29 | tool call | A failed call is marked | `AV/AgentThread.tsx:74,84` | Has: Failed to run in the title, and the line's error mark |
| LV-30 | tool call | "(no arguments)" for a call with none | `AV/AgentThread.tsx:96` | Has |
| LV-31 | composer | A message box that grows, Enter sends, a Send button | `AV/AgentThread.tsx:633-656`; `ACP.test:2517` | Has |
| LV-32 | composer | Send works while the session is mid-turn | `ACP.test:2490,2517` | Has |
| LV-33 | composer | With an empty box, a press on Send is refused and says "Type a message first." | `AV/AgentThread.tsx:514-522`; `ACP.test:2546,3242` | Partly: Send is greyed, with no reason |
| LV-34 | composer | The placeholder names the agent, the delivery mode and "/ for commands" | `ACP:483-487` | Partly: "Message <name>…" |
| LV-35 | composer | The draft stays with its session, across a move to another and a sleep | `AV/AgentRuntimeThread.tsx:264`; `ACP.test:2773,2793` | Has (`proto/data/agent-conversation.ts:206`) |
| LV-36 | composer | Delivery mode picker: Send, Aside, BTW, narrowed to what the session takes | `ACP:204-215,510`; `ACP.test:865,2897` | Missing: the mode is picked for the person, the first of Send, Aside, BTW the session lists |
| LV-37 | composer | Each press is its own keyed write, sent behind the earlier ones; leaving the view leaves it being tried | `CV/useSessionSends.ts`; `ACP.test:935,976,1028,2703` | Has, through upstream's hook |
| LV-38 | turn | A message not yet made shows as "Your message" with its state: Waiting to send, Sending…, Still sending | `CV/PendingSendTurn.tsx`; `ACP.test:1028,2628` | Partly: a bubble with Queued, Sending, Still sending or Not sent |
| LV-39 | turn | A refused send says why, with Retry and Discard | `CV/PendingSendTurn.tsx:54-74`; `ACP.test:1091,2600` | Missing: "Not sent" and no control, so the message is stuck |
| LV-40 | turn | A late send offers Stop trying | `CV/PendingSendTurn.tsx:109`; `ACP.test:1126` | Missing |
| LV-41 | turn | A waiting send offers Discard, and says when it waits on a sign-out in another tab | `CV/PendingSendTurn.tsx:76-103` | Missing |
| LV-42 | composer | A hint line under the box: how to open the pickers and who a pick tells | `AV/AgentThread.tsx:671`; `AV/AgentThread.refs.test:498` | Missing |
| LV-43 | triggers | `/` lists the session's own commands, filtered as typed, 50 at most, each description whole | `AV/AgentThread.tsx:331-430`; `ACP.test:1507,1595,1750` | Missing |
| LV-44 | triggers | `/` opens at the start, after a space or a line break, never inside a word | `AV/AgentThread.tsx:291`; `ACP.test:1690` | Missing |
| LV-45 | triggers | A pick writes `/name` at the start of a message and the bare name inside a sentence | `AV/AgentThread.tsx:317`; `ACP.test:1530,1709` | Missing |
| LV-46 | triggers | Commands only the terminal runs are listed last, marked "terminal only" | `AV/AgentThread.tsx:344,384` | Missing |
| LV-47 | triggers | No command list in BTW, or for a session that sent none | `ACP:295`; `ACP.test:1611` | Missing |
| LV-48 | triggers | `[[`, `@` and `#` open the reference picker over every kind | `AV/ReferenceTriggers.tsx`; `AV/AgentThread.refs.test:219,246` | Missing |
| LV-49 | triggers | A row's parts open in the picker: an issue's blocks, an agent's documents | `AV/ReferenceTriggers.tsx:295`; `AV/AgentThread.refs.test:269,381,437` | Missing |
| LV-50 | triggers | A picked agent is written as a mention; in a link's address, as a bare address | `AV/ReferenceTriggers.tsx:279`; `AV/AgentThread.refs.test:498,539` | Missing |
| LV-51 | keys | In an open list: arrows move, Enter takes the row, Escape closes, ArrowRight and ArrowLeft open and close parts; safe during an input-method composition | `AV/AgentThread.tsx:363`; `ACP.test:1557`; `AV/AgentThread.refs.test:293,332,358,419,474` | Missing |
| LV-52 | settings | The session's model and thinking level under the box, as its settings frame reports them | `AV/SessionSettings.tsx:147`; `ACP.test:1837` | Missing |
| LV-53 | settings | A model picker, grouped by provider, and a thinking-level picker; a pick sends `/model` or `/effort` | `AV/SessionSettings.tsx:238-329`, `AV/use-session-switch.ts:33`; `ACP.test:2215` | Missing |
| LV-54 | settings | While a switch waits, the pickers and Send hold, and the placeholder says so | `ACP:363,484`; `ACP.test:2252,2815` | Missing |
| LV-55 | settings | A line on the latest switch: the session's reply, its refusal, or no answer after 30 s | `AV/use-session-switch.ts:132-150`; `AV/use-session-switch.test:98-232` | Missing |
| LV-56 | settings | A notice saying why a session offers no picker | `AV/conversation.ts:386`; `AV/conversation.test:794-851` | Missing |
| LV-57 | settings | A refused or stopped switch says so above the thread | `ACP:454`; `ACP.test:2327,2359,2383` | Missing |
| LV-58 | keys | Picker keys: arrows step, Enter picks, leaving drops the step | `AV/SessionSettings.tsx:87`; `AV/SessionSettings.test:213-384` | Missing |
| LV-59 | composer | The machine the session runs on, in the row under the box | `ACP:538`; `ACP.test:3102` | Missing |
| LV-60 | composer | The session's working directory, in that row | `ACP:549`; `ACP.test:3102` | Missing |
| LV-61 | composer | "Not in the live session list — it may have ended", in that row | `ACP:528`; `ACP.test:1200` | Missing |
| LV-62 | settings | Context ring: how full the window is, with a panel of the tokens, the window and a warning from 80% | `dispatch/web/src/components/ContextRing.tsx`; `ACP.test:3126-3188` | Has: a ring with the share in the header, in shadcn's Context shape: a hover card with the tokens, the window, a bar and upstream's words, warning from 80% |
| LV-63 | composer | A `?` help panel: what `!` does, where `/` runs, what is kept; Escape or a press outside closes it | `AV/MessageBoxHelp.tsx`; `AV/MessageBoxHelp.test:17,48,68` | Missing |
| LV-64 | composer | `!` at the start runs the rest as a shell command in the session | `AV/MessageBoxHelp.tsx:67`, `AV/AgentRuntimeThread.tsx:52` | Partly: the text goes as typed, so the session runs it, and its report takes over the message (LV-21); nothing in the box says so |
| LV-65 | scroll | The view follows the live end while the reader is there | `AV/use-live-follow.ts`; `AV/use-live-follow.test:261,273` | Has, through upstream's `useLiveFollow` |
| LV-66 | scroll | A scroll back stops the following, also while a turn streams | `AV/use-live-follow.test:287,472` | Has, through upstream's `useLiveFollow` |
| LV-67 | scroll | "Jump to latest" with a count of the new turns | `AV/AgentThread.tsx:600-609`; `AV/use-live-follow.test:328,370` | Has: "Jump to latest · N new", counted by upstream's `useLiveFollow` |
| LV-68 | scroll | The reader's own send takes them back to the live end | `ACP:321`; `AV/use-live-follow.test:388` | Has: each send the session accepts bumps upstream's own-send count |
| LV-69 | scroll | The reader's place is kept when the transcript rebuilds from a replay (a reconnect, a rotation) | `AV/use-live-follow.ts:274`; `AV/use-live-follow.test:413-558` | Has: the replay count reaches upstream's `useLiveFollow`, which keeps the turn read |
| LV-70 | scroll | The reader's place is kept across leaving the view and coming back, a sleep included | `AV/live-views.ts:188`; `AV/use-live-follow.test:585,609,645` | Has: the place is kept in upstream's live-view registry and restored on waking |
| LV-71 | scroll | Floating notices keep clear of the composer and of Jump to latest | `AV/AgentThread.tsx:534-537` | Has: the message box, and the jump while it shows, are foot elements of upstream's `useFootInset`, in the view in front |
| LV-72 | live views | A view outlives its route: one in front, one lingering 30 s, the rest asleep | `AV/MountedLiveViews.tsx`; `AV/live-views.test:25-73` | Has (`proto/shell/live-views.tsx`, on upstream's registry) |
| LV-73 | live views | Coming back to a lingering view costs no new watch | `AV/MountedLiveViews.test:284` | Has |
| LV-74 | live views | Only the view in front marks replies read, and a failed read mark is retried | `ACP:311`; `ACP.test:375,406`; `AV/MountedLiveViews.test:328` | Has |
| LV-75 | live views | A view that throws takes only itself down | `AV/MountedLiveViews.test:392` | Has |
| LV-76 | live views | A conversation that cannot be drawn costs the thread only: the header and the composer stay | `AV/AgentConversationPage.boundary.test:94`, `AV/AgentThread.tsx:540` | Has: upstream's boundary around the turns alone; the title, header and message box stay |
| LV-77 | live views | An unsent draft, or a pin, keeps a sleeping view's entry | `AV/live-views.test:103,122` | Has, through the registry |
| LV-78 | live views | The rail's row says live, live 30s or asleep | `AV/live-views.ts:143` | Has, on the sidebar's pinned row |
| LV-79 | live views | The stream connects, goes live on the session's answer and reconnects; two views share one socket | `AV/useAgentStream.ts`; `ACP.test:1302,1405` | Has, through upstream's hook |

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
6. **Nothing says where the session runs** (LV-59, LV-60), and there is no help for `!` and `/` (LV-63).
