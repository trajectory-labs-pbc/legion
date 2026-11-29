# Agent chat parity: upstream's live view against the prototype

The list was read from upstream's code and tests at the prototype's head `498750d4e`. Each row of a rebuilt region gets a test whose name starts with its id.

Summary: upstream's live view has 79 features here. The prototype has 44, has 19 partly, and is missing 16. What it has is mostly what upstream's own hooks give it for free (the stream, the keyed sends, the live-view registry). What it lacks is nearly everything a person does in the chat beyond typing a message and reading the answer.

Short names in the table:
- `AV/` is `dispatch/web/src/features/agent-view/`, and `CV/` is `dispatch/web/src/features/conversation/`.
- `ACP` is `AV/AgentConversationPage.tsx`; `ACP.test` is its test file; the number after a test file is the line of the test.
- `proto` is `tl-dispatch/src/`.

## Features

| Id | Area | Feature | Upstream file and test | Prototype |
| --- | --- | --- | --- | --- |
| LV-1 | header | A way back to the Agents list | `ACP:387`; `ACP.test:3081` | Has: the "Agents" breadcrumb |
| LV-2 | header | The agent's name with its running-state mark, linking nowhere | `ACP:392`; `ACP.test:487` | Partly: the name as plain text, no state mark |
| LV-3 | header | The browser tab is named after the agent, by the view in front only | `ACP:242`; `AV/MountedLiveViews.test:367` | Missing |
| LV-4 | presence | Connection presence as a dot and words, with a title: Connecting to the session, Live, Not answering, Reconnecting, unavailable | `ACP:75-90,395`; `ACP.test:1302` | Partly: a word only, plus "Working" |
| LV-5 | presence | "Not in the session list" once the registry drops a session the view saw listed | `ACP:114,255`; `ACP.test:2047` | Missing |
| LV-6 | presence | Unresponsive note with when the session was last seen; never "Live" beside it | `ACP:425`; `ACP.test:1976,2100` | Missing |
| LV-7 | presence | The session list's own read state: loading, refilling, listener unreachable | `ACP:409-419`; `ACP.test:1200` | Missing |
| LV-8 | header | Pin and unpin the agent; the rail lists it | `ACP:431`; `ACP.test:2997,3021` | Missing |
| LV-9 | transcript | "Could not load your messages with this session" when the stored read fails | `ACP:438` | Missing |
| LV-10 | transcript | "This Dispatch cannot reach the session's conversation" when the stream is refused | `ACP:443`; `ACP.test:1365` | Partly: the header says "Conversation unavailable" |
| LV-11 | composer | A warning that the session advertises no delivery mode, and why | `ACP:449`, `CV/delivery.ts:90`; `ACP.test:1159` | Has: a warning above the box, said only of a session a current list holds (`proto/data/agent-conversation.ts`, `deliveryChoice`) |
| LV-12 | transcript | The empty slot says why it is empty: not answering, missed heartbeats, left the list, or nothing yet | `ACP:126-199`; `ACP.test:1863,2184` | Partly: always "Nothing yet", also while it connects |
| LV-13 | transcript | A line above the turns while the session is silent, by the relay's word, the registry's, or both; kept through a reconnect | `AV/AgentThread.tsx:552`; `ACP.test:1884,1934,2158` | Missing |
| LV-14 | transcript | Streamed turns: the newest snapshot of each wins, ordered by the session's clock | `AV/conversation.ts:207`; `AV/conversation.test:50,60` | Has, through upstream's `useAgentStream` |
| LV-15 | transcript | A frame this build cannot draw is dropped, not thrown | `AV/conversation.ts:136`; `AV/conversation.test:129` | Has, through the same hook |
| LV-16 | transcript | Stored Dispatch messages interleaved with the stream by time; two in one millisecond keep their order | `AV/AgentRuntimeThread.tsx:186-220`; `ACP.test:375,505` | Partly: interleaved by millisecond only |
| LV-17 | turn | The reader's own message as a bubble at the right | `AV/AgentThread.tsx:199` | Has |
| LV-18 | turn | Someone else's message to the session on the left, with its author and issue key | `AV/AgentThread.tsx:183-197`; `ACP.test:427` | Missing: drawn as the reader's own bubble; the author is only in `aria-label` (`proto/parts/conversation/message.tsx:38`) |
| LV-19 | turn | The session's reply through Dispatch as a card labelled "Reply via Dispatch" | `AV/AgentThread.tsx:230`; `ACP.test:375` | Partly: an ordinary agent turn, unlabelled |
| LV-20 | turn | A message the session took as its own turn shows once, and only when the turn says what the person wrote | `AV/conversation.ts:514,546`; `ACP.test:551,594,695,719` | Partly: deduped by the tag alone, so a forged tag hides the stored copy (`proto/data/agent-conversation.ts:135`) |
| LV-21 | turn | A `!command` report takes over the person's message, and the session's repeat of it is not drawn | `AV/AgentRuntimeThread.tsx:65,175`; `ACP.test:623,657` | Missing: the repeat shows |
| LV-22 | turn | A picture in a person's message shows once; the stream's `[image]` line is accounted for | `AV/conversation.ts:441-531`; `ACP.test:783,830` | Partly: pictures draw through upstream's Markdown; no placeholder rule |
| LV-23 | turn | Edited mark, and a deleted line in place of a deleted message | `AV/AgentThread.tsx:149-165`; `ACP.test:2951` | Missing: a deleted message is an empty bubble |
| LV-24 | turn | The model that wrote a turn, above it | `AV/AgentThread.tsx:251`; `ACP.test:1262` | Missing |
| LV-25 | turn | "writing…" on a turn still streaming | `AV/AgentThread.tsx:260`; `AV/conversation.test:105` | Partly: the header says "Working"; nothing on the turn |
| LV-26 | turn | Markdown formats as it streams, once per frame; a single newline is a line break | `AV/AgentThread.tsx:120`, `AV/useFrameCoalesced.ts` | Partly: Markdown, with no line-break rule and a parse per delta |
| LV-27 | reasoning | Reasoning drawn, muted and italic | `AV/AgentThread.tsx:124` | Missing: dropped at `proto/data/agent-conversation.ts:90` |
| LV-28 | tool call | A tool call folded by default: its name and running, done or failed; it opens to its arguments and result | `AV/AgentThread.tsx:68-106`; `AV/conversation.test:68` | Has, with a summary of the arguments on the line |
| LV-29 | tool call | A failed call is marked | `AV/AgentThread.tsx:74,84` | Has |
| LV-30 | tool call | "(no arguments)" for a call with none | `AV/AgentThread.tsx:96` | Missing: an empty block |
| LV-31 | composer | A message box that grows, Enter sends, a Send button | `AV/AgentThread.tsx:633-656`; `ACP.test:2517` | Has |
| LV-32 | composer | Send works while the session is mid-turn | `ACP.test:2490,2517` | Has |
| LV-33 | composer | With an empty box, a press on Send is refused and says "Type a message first." | `AV/AgentThread.tsx:514-522`; `ACP.test:2546,3242` | Partly: Send is greyed, with no reason |
| LV-34 | composer | The placeholder names the agent, the delivery mode and "/ for commands" | `ACP:483-487` | Has: "Message <name> — delivered as <mode>, / for commands…" where the session lists commands |
| LV-35 | composer | The draft stays with its session, across a move to another and a sleep | `AV/AgentRuntimeThread.tsx:264`; `ACP.test:2773,2793` | Has (`proto/data/agent-conversation.ts:206`) |
| LV-36 | composer | Delivery mode picker: Send, Aside, BTW, narrowed to what the session takes | `ACP:204-215,510`; `ACP.test:865,2897` | Has: a menu in the composer's foot row (`proto/parts/conversation/picker-menu.tsx`) |
| LV-37 | composer | Each press is its own keyed write, sent behind the earlier ones; leaving the view leaves it being tried | `CV/useSessionSends.ts`; `ACP.test:935,976,1028,2703` | Has, through upstream's hook |
| LV-38 | turn | A message not yet made shows as "Your message" with its state: Waiting to send, Sending…, Still sending | `CV/PendingSendTurn.tsx`; `ACP.test:1028,2628` | Partly: a bubble with upstream's state words (Waiting to send, Sending…, Still sending), without the "Your message" label |
| LV-39 | turn | A refused send says why, with Retry and Discard | `CV/PendingSendTurn.tsx:54-74`; `ACP.test:1091,2600` | Has: the reason under the message, with Retry and Discard (`proto/data/held-send.ts`, `proto/parts/conversation/pending-send-line.tsx`) |
| LV-40 | turn | A late send offers Stop trying | `CV/PendingSendTurn.tsx:109`; `ACP.test:1126` | Has: Stop trying, then Stopping… that takes no press |
| LV-41 | turn | A waiting send offers Discard, and says when it waits on a sign-out in another tab | `CV/PendingSendTurn.tsx:76-103` | Has |
| LV-42 | composer | A hint line under the box: how to open the pickers and who a pick tells | `AV/AgentThread.tsx:671`; `AV/AgentThread.refs.test:498` | Has: upstream's own line for this box, which the box names as its description |
| LV-43 | triggers | `/` lists the session's own commands, filtered as typed, 50 at most, each description whole | `AV/AgentThread.tsx:331-430`; `ACP.test:1507,1595,1750` | Partly: as upstream, but a description longer than its row is cut, as every list row's is (LR3) |
| LV-44 | triggers | `/` opens at the start, after a space or a line break, never inside a word | `AV/AgentThread.tsx:291`; `ACP.test:1690` | Has |
| LV-45 | triggers | A pick writes `/name` at the start of a message and the bare name inside a sentence | `AV/AgentThread.tsx:317`; `ACP.test:1530,1709` | Has |
| LV-46 | triggers | Commands only the terminal runs are listed last, marked "terminal only" | `AV/AgentThread.tsx:344,384` | Has |
| LV-47 | triggers | No command list in BTW, or for a session that sent none | `ACP:295`; `ACP.test:1611` | Has |
| LV-48 | triggers | `[[`, `@` and `#` open the reference picker over every kind | `AV/ReferenceTriggers.tsx`; `AV/AgentThread.refs.test:219,246` | Partly: upstream's picker under its kinds' headings, but a row has no kind icon, an agent's row no running-state mark, and a search hit's words show as written rather than as plain text |
| LV-49 | triggers | A row's parts open in the picker: an issue's blocks, an agent's documents | `AV/ReferenceTriggers.tsx:295`; `AV/AgentThread.refs.test:269,381,437` | Has: a Blocks or Documents control on the row, and ArrowRight and ArrowLeft |
| LV-50 | triggers | A picked agent is written as a mention; in a link's address, as a bare address | `AV/ReferenceTriggers.tsx:279`; `AV/AgentThread.refs.test:498,539` | Has |
| LV-51 | keys | In an open list: arrows move, Enter takes the row, Escape closes, ArrowRight and ArrowLeft open and close parts; safe during an input-method composition | `AV/AgentThread.tsx:363`; `ACP.test:1557`; `AV/AgentThread.refs.test:293,332,358,419,474` | Has, Safari's confirming Enter included |
| LV-52 | settings | The session's model and thinking level under the box, as its settings frame reports them | `AV/SessionSettings.tsx:147`; `ACP.test:1837` | Has: in the composer's foot row, a menu or the value as text (`proto/data/session-settings.ts`) |
| LV-53 | settings | A model picker, grouped by provider, and a thinking-level picker; a pick sends `/model` or `/effort` | `AV/SessionSettings.tsx:238-329`, `AV/use-session-switch.ts:33`; `ACP.test:2215` | Has: two menus in shadcn's Model Selector shape (`proto/parts/conversation/picker-menu.tsx`), sent through upstream's `useSessionSwitch` |
| LV-54 | settings | While a switch waits, the pickers and Send hold, and the placeholder says so | `ACP:363,484`; `ACP.test:2252,2815` | Has |
| LV-55 | settings | A line on the latest switch: the session's reply, its refusal, or no answer after 30 s | `AV/use-session-switch.ts:132-150`; `AV/use-session-switch.test:98-232` | Partly: the line and its timeout are upstream's; the session's reply is quoted as plain text, not drawn as Markdown |
| LV-56 | settings | A notice saying why a session offers no picker | `AV/conversation.ts:386`; `AV/conversation.test:794-851` | Has: a line under the box |
| LV-57 | settings | A refused or stopped switch says so above the thread | `ACP:454`; `ACP.test:2327,2359,2383` | Has: a danger alert above the box rather than above the thread |
| LV-58 | keys | Picker keys: arrows step, Enter picks, leaving drops the step | `AV/SessionSettings.tsx:87`; `AV/SessionSettings.test:213-384` | Has: the menu's own keys (arrows move, Enter picks, Escape closes with no change) |
| LV-59 | composer | The machine the session runs on, in the row under the box | `ACP:538`; `ACP.test:3102` | Has: in the line under the box |
| LV-60 | composer | The session's working directory, in that row | `ACP:549`; `ACP.test:3102` | Has: in that line, cut to fit, whole in its title |
| LV-61 | composer | "Not in the live session list — it may have ended", in that row | `ACP:528`; `ACP.test:1200` | Has: in that line, only from a current list |
| LV-62 | settings | Context ring: how full the window is, with a panel of the tokens, the window and a warning from 80% | `dispatch/web/src/components/ContextRing.tsx`; `ACP.test:3126-3188` | Has, in shadcn's Context shape: a button with the share rather than a ring, beside Send |
| LV-63 | composer | A `?` help panel: what `!` does, where `/` runs, what is kept; Escape or a press outside closes it | `AV/MessageBoxHelp.tsx`; `AV/MessageBoxHelp.test:17,48,68` | Has: in the foot row beside Send, in upstream's words |
| LV-64 | composer | `!` at the start runs the rest as a shell command in the session | `AV/MessageBoxHelp.tsx:67`, `AV/AgentRuntimeThread.tsx:52` | Partly: the text goes as typed, so the session runs it, and the `?` panel says so; its report doubles (LV-21) |
| LV-65 | scroll | The view follows the live end while the reader is there | `AV/use-live-follow.ts`; `AV/use-live-follow.test:261,273` | Has |
| LV-66 | scroll | A scroll back stops the following, also while a turn streams | `AV/use-live-follow.test:287,472` | Has |
| LV-67 | scroll | "Jump to latest" with a count of the new turns | `AV/AgentThread.tsx:600-609`; `AV/use-live-follow.test:328,370` | Partly: the button, with no count |
| LV-68 | scroll | The reader's own send takes them back to the live end | `ACP:321`; `AV/use-live-follow.test:388` | Missing |
| LV-69 | scroll | The reader's place is kept when the transcript rebuilds from a replay (a reconnect, a rotation) | `AV/use-live-follow.ts:274`; `AV/use-live-follow.test:413-558` | Missing |
| LV-70 | scroll | The reader's place is kept across leaving the view and coming back, a sleep included | `AV/live-views.ts:188`; `AV/use-live-follow.test:585,609,645` | Partly: kept while the view lingers; after a sleep it opens at the end |
| LV-71 | scroll | Floating notices keep clear of the composer and of Jump to latest | `AV/AgentThread.tsx:534-537` | Missing |
| LV-72 | live views | A view outlives its route: one in front, one lingering 30 s, the rest asleep | `AV/MountedLiveViews.tsx`; `AV/live-views.test:25-73` | Has (`proto/shell/live-views.tsx`, on upstream's registry) |
| LV-73 | live views | Coming back to a lingering view costs no new watch | `AV/MountedLiveViews.test:284` | Has |
| LV-74 | live views | Only the view in front marks replies read, and a failed read mark is retried | `ACP:311`; `ACP.test:375,406`; `AV/MountedLiveViews.test:328` | Has |
| LV-75 | live views | A view that throws takes only itself down | `AV/MountedLiveViews.test:392` | Has |
| LV-76 | live views | A conversation that cannot be drawn costs the thread only: the header and the composer stay | `AV/AgentConversationPage.boundary.test:94`, `AV/AgentThread.tsx:540` | Partly: one boundary around the whole view |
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
6. **A silent session looks like a quiet one** (LV-5, LV-6, LV-12, LV-13). The view says "Nothing yet" for a session that has ended, missed its heartbeats or cannot stream.
7. **Who said what is lost** (LV-18, LV-19, LV-23). Another person's or agent's message is drawn as the reader's own; a Dispatch reply is unlabelled; a deleted message is an empty bubble.
8. **No reasoning, no per-turn model, no "writing…" on the turn** (LV-27, LV-24, LV-25).
9. **No context ring** (LV-62): nothing says how full the session's window is.
10. **Scroll loses the reader** (LV-67 to LV-70): no count of new turns, no return to the end after a send, and the place is lost on a reconnect or a sleep.
11. **No pin, and the tab is not named** (LV-8, LV-3).
12. **Nothing says where the session runs** (LV-59, LV-60), and there is no help for `!` and `/` (LV-63).

Two more are about what the transcript may be trusted for, not about a control: a `!` command's report shows twice (LV-21), and a streamed turn with a forged tag can hide a person's stored message (LV-20).
