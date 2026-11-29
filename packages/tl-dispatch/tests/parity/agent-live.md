# Agent chat parity: upstream's live view against the prototype

The list was read from upstream's code and tests at the prototype's head `498750d4e`. Each row of a rebuilt region gets a test whose name starts with its id.

Summary: upstream's live view has 79 features here. The prototype has 74, has 5 partly, and is missing 0.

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
| LV-1 | Header | A way back to the Agents list |  | Prototype: Has: the "Agents" breadcrumb, which always names the agent: a chat has no title block, so the turns start at the top. Upstream: `ACP:387`; `ACP.test:3081` |
| LV-2 | Header | The agent's name with its running-state mark, linking nowhere |  | Prototype: Has: the name in the bar's breadcrumb, linking nowhere, led by the session's own row mark on the Agents page (`useAgentRow`), so the list and the bar always show one glyph, the cross for Unresponsive. The running state by upstream's registry rule (`useAgentRegistry`), in upstream's words, is the first words of the tooltip of the connection's word after the name, while one shows. Upstream: `ACP:392`; `ACP.test:487` |
| LV-3 | Header | The browser tab is named after the agent, by the view in front only |  | Prototype: Has: upstream's `useDocumentTitle`, by the view in front only. Upstream: `ACP:242`; `AV/MountedLiveViews.test:367` |
| LV-4 | Presence | Connection presence as a dot and words, with a title: Connecting to the session, Live, Not answering, Reconnecting, unavailable |  | Prototype: Has: nothing after the agent's name in the bar while live, and no dot; otherwise a muted word (Connecting…, Reconnecting…, Offline), its tooltip the running state then the connection in upstream's words; the line above the turns says the silence once. Upstream: `ACP:75-90,395`; `ACP.test:1302` |
| LV-5 | Presence | "Not in the session list" once the registry drops a session the view saw listed |  | Prototype: Has: the bar's Offline word, its tooltip the running state then what the list shows, once the view saw it listed. Upstream: `ACP:114,255`; `ACP.test:2047` |
| LV-6 | Presence | Unresponsive note with when the session was last seen; never "Live" beside it |  | Prototype: Has: the registry's word on the missed heartbeats once, above the turns or in the empty slot, with "Last seen <time>", the bar's cross glyph before the name, and no connection word beside it. Upstream: `ACP:425`; `ACP.test:1976,2100` |
| LV-7 | Presence | The session list's own read state: loading, refilling, listener unreachable |  | Prototype: Has: refilling and loading lines above the turns, and the unreachable listener as a compact danger alert; the bar adds no word for the unknown running state. Upstream: `ACP:409-419`; `ACP.test:1200` |
| LV-8 | Header | Pin and unpin the agent; the rail lists it |  | Prototype: Has: upstream's pin (`useAgentPinWrite`), from the header; the rail lists it. Upstream: `ACP:431`; `ACP.test:2997,3021` |
| LV-9 | Transcript | "Could not load your messages with this session" when the stored read fails |  | Prototype: Has: the compact read failure above the turns, announced, with its Retry. Upstream: `ACP:438` |
| LV-10 | Transcript | "This Dispatch cannot reach the session's conversation" when the stream is refused |  | Prototype: Has: a compact danger alert above the turns, and the presence line. Upstream: `ACP:443`; `ACP.test:1365` |
| LV-11 | Composer | A warning that the session advertises no delivery mode, and why |  | Prototype: Has: a notice above the box, said only of a session a current list holds (`proto/data/agent-conversation.ts`, `deliveryChoice`). Upstream: `ACP:449`, `CV/delivery.ts:90`; `ACP.test:1159` |
| LV-12 | Transcript | The empty slot says why it is empty: not answering, missed heartbeats, left the list, or nothing yet |  | Prototype: Has: the empty slot says the relay's word, the list's, or nothing yet; still turns only while it connects with nothing said. Upstream: `ACP:126-199`; `ACP.test:1863,2184` |
| LV-13 | Transcript | A line above the turns while the session is silent, by the relay's word, the registry's, or both; kept through a reconnect |  | Prototype: Has: the line above the turns, outside the scroller, a muted caption with the status role (no box, no bold), kept through a reconnect; the bar's word is Offline, never the reason. Upstream: `AV/AgentThread.tsx:552`; `ACP.test:1884,1934,2158` |
| LV-14 | Transcript | Streamed turns: the newest snapshot of each wins, ordered by the session's clock | untested | Prototype: Has, through upstream's `useAgentStream`. Upstream: `AV/conversation.ts:207`; `AV/conversation.test:50,60` |
| LV-15 | Transcript | A frame this build cannot draw is dropped, not thrown | untested | Prototype: Has, through the same hook. Upstream: `AV/conversation.ts:136`; `AV/conversation.test:129` |
| LV-16 | Transcript | Stored Dispatch messages interleaved with the stream by time; two in one millisecond keep their order |  | Prototype: Has: stored messages in Dispatch's microsecond order, merged stably with the stream by millisecond. Upstream: `AV/AgentRuntimeThread.tsx:186-220`; `ACP.test:375,505` |
| LV-17 | Turn | The reader's own message as a bubble at the right |  | Prototype: Has: the quiet bubble at the right with its sending state under it; its time is a tooltip over it, and hidden text for a screen reader. Upstream: `AV/AgentThread.tsx:199` |
| LV-18 | Turn | Someone else's message to the session on the left, with its author and issue key |  | Prototype: Has: unboxed text under one line: the author's face and name, the time, and the issue as a quiet chip with its status glyph, key and title. Upstream: `AV/AgentThread.tsx:183-197`; `ACP.test:427` |
| LV-19 | Turn | The session's reply through Dispatch as a card labelled "Reply via Dispatch" |  | Prototype: Has: the agent's own unboxed turn, with no face or name; its muted line says "via Dispatch", its time in the line's tooltip. Upstream: `AV/AgentThread.tsx:230`; `ACP.test:375` |
| LV-20 | Turn | A message the session took as its own turn shows once, and only when the turn says what the person wrote |  | Prototype: Has: upstream's rule through the seam; only a person's message, and only a turn that says it or reports their `!` line. Upstream: `AV/conversation.ts:514,546`; `ACP.test:551,594,695,719` |
| LV-21 | Turn | A `!command` report takes over the person's message, and the session's repeat of it is not drawn |  | Prototype: Has: the report takes over the message and the session's repeat is dropped. Upstream: `AV/AgentRuntimeThread.tsx:65,175`; `ACP.test:623,657` |
| LV-22 | Turn | A picture in a person's message shows once; the stream's `[image]` line is accounted for |  | Prototype: Has: upstream's `turnSaysBody` accounts for the `[image]` line, and one picture more shows beside it. Upstream: `AV/conversation.ts:441-531`; `ACP.test:783,830` |
| LV-23 | Turn | Edited mark, and a deleted line in place of a deleted message |  | Prototype: Has: "edited" on the turn's line, and "Deleted by <name> · <time>" in place of the text. Upstream: `AV/AgentThread.tsx:149-165`; `ACP.test:2951` |
| LV-24 | Turn | The model that wrote a turn, above it |  | Prototype: Has: the model on the turn's line, cut to it and whole in a tooltip. Upstream: `AV/AgentThread.tsx:251`; `ACP.test:1262` |
| LV-25 | Turn | "writing…" on a turn still streaming |  | Prototype: Has: "Writing…" on the turn's line while it streams. Upstream: `AV/AgentThread.tsx:260`; `AV/conversation.test:105` |
| LV-26 | Turn | Markdown formats as it streams, once per frame; a single newline is a line break |  | Prototype: Has: a single newline is a line break, and the text is read once per frame by upstream's `useFrameCoalesced`. Upstream: `AV/AgentThread.tsx:120`, `AV/useFrameCoalesced.ts` |
| LV-27 | Reasoning | Reasoning drawn, muted and italic |  | Prototype: Has: a `Reasoning` step on the turn's trace, open while it is written, then Thought; muted, and not italic, which the design rules keep off long 12 px text (`proto/parts/conversation/reasoning.tsx`). Upstream: `AV/AgentThread.tsx:124` |
| LV-28 | Tool call | A tool call folded by default: its name and running, done or failed; it opens to its arguments and result |  | Prototype: Has: a `Tool` step on the turn's trace, folded, its title saying what ran (`proto/parts/conversation/tool.tsx`). Upstream: `AV/AgentThread.tsx:68-106`; `AV/conversation.test:68` |
| LV-29 | Tool call | A failed call is marked |  | Prototype: Has: Failed to run in the title, and the line's error mark. Upstream: `AV/AgentThread.tsx:74,84` |
| LV-30 | Tool call | "(no arguments)" for a call with none |  | Prototype: Has. Upstream: `AV/AgentThread.tsx:96` |
| LV-31 | Composer | A message box that grows, Enter sends, a Send button |  | Prototype: Has: one rounded box on the muted fill with a 1 px edge, which grows to a limit; Enter sends through upstream's key engine, Shift+Enter starts a line, and Send stands at the right: a round arrow named "Send message", the foot row's one filled control, with the help beside it. Below 1280 px the controls keep their drawn size, and the 44 px a finger needs is a box around each. Upstream: `AV/AgentThread.tsx:633-656`; `ACP.test:2517` |
| LV-32 | Composer | Send works while the session is mid-turn |  | Prototype: Has: Send stays pressable while a turn streams, and a press goes out at once in the mode picked. Upstream: `ACP.test:2490,2517` |
| LV-33 | Composer | With an empty box, a press on Send is refused and says "Type a message first." |  | Prototype: Partly: Send is greyed while the box is empty, as a chat's Send is (a muted disc with its arrow at full strength), so no press reaches a refusal and "Type a message first." is never said. Upstream: `AV/AgentThread.tsx:514-522`; `ACP.test:2546,3242` |
| LV-34 | Composer | The placeholder names the agent, the delivery mode and "/ for commands" |  | Prototype: Partly: a short "Message <name>…", as a chat's box says; the delivery mode stands on its own menu in the box, and the help panel says what `/` does. Upstream: `ACP:483-487` |
| LV-35 | Composer | The draft stays with its session, across a move to another and a sleep |  | Prototype: Has: kept in upstream's live-view registry under the session (`proto/data/agent-conversation.ts`). Upstream: `AV/AgentRuntimeThread.tsx:264`; `ACP.test:2773,2793` |
| LV-36 | Composer | Delivery mode picker: Send, Aside, BTW, narrowed to what the session takes |  | Prototype: Has: a quiet menu led by its glyph, at the left of the box's foot row (`proto/parts/conversation/picker-menu.tsx`). Upstream: `ACP:204-215,510`; `ACP.test:865,2897` |
| LV-37 | Composer | Each press is its own keyed write, sent behind the earlier ones; leaving the view leaves it being tried |  | Prototype: Has, through upstream's `useSessionSends`. Upstream: `CV/useSessionSends.ts`; `ACP.test:935,976,1028,2703` |
| LV-38 | Turn | A message not yet made shows as "Your message" with its state: Waiting to send, Sending…, Still sending |  | Prototype: Has: a bubble named "Your message" at its head and to a screen reader, with upstream's state words (Waiting to send, Sending…, Still sending). Upstream: `CV/PendingSendTurn.tsx`; `ACP.test:1028,2628` |
| LV-39 | Turn | A refused send says why, with Retry and Discard |  | Prototype: Has: the reason under the message, with Retry and Discard (`proto/data/held-send.ts`, `proto/parts/conversation/pending-send-line.tsx`). Upstream: `CV/PendingSendTurn.tsx:54-74`; `ACP.test:1091,2600` |
| LV-40 | Turn | A late send offers Stop trying |  | Prototype: Has: Stop trying, then Stopping… that takes no press. Upstream: `CV/PendingSendTurn.tsx:109`; `ACP.test:1126` |
| LV-41 | Turn | A waiting send offers Discard, and says when it waits on a sign-out in another tab |  | Prototype: Has. Upstream: `CV/PendingSendTurn.tsx:76-103` |
| LV-42 | Composer | A hint line under the box: how to open the pickers and who a pick tells |  | Prototype: Has: upstream's own line for this box, which the box names as its description; it is hidden under the box and shown in the help panel, so the lines under the box stay short. Upstream: `AV/AgentThread.tsx:671`; `AV/AgentThread.refs.test:498` |
| LV-43 | Triggers | `/` lists the session's own commands, filtered as typed, 50 at most, each description whole |  | Prototype: Partly: as upstream, but each row is one menu line, so a description longer than the line is cut. Upstream: `AV/AgentThread.tsx:331-430`; `ACP.test:1507,1595,1750` |
| LV-44 | Triggers | `/` opens at the start, after a space or a line break, never inside a word |  | Prototype: Has. Upstream: `AV/AgentThread.tsx:291`; `ACP.test:1690` |
| LV-45 | Triggers | A pick writes `/name` at the start of a message and the bare name inside a sentence |  | Prototype: Has. Upstream: `AV/AgentThread.tsx:317`; `ACP.test:1530,1709` |
| LV-46 | Triggers | Commands only the terminal runs are listed last, marked "terminal only" |  | Prototype: Has. Upstream: `AV/AgentThread.tsx:344,384` |
| LV-47 | Triggers | No command list in BTW, or for a session that sent none |  | Prototype: Has. Upstream: `ACP:295`; `ACP.test:1611` |
| LV-48 | Triggers | `[[`, `@` and `#` open the reference picker over every kind |  | Prototype: Partly: upstream's picker under its kinds' headings, but a row has no kind icon, an agent's row no running-state mark, and a search hit's words show as written rather than as plain text. Upstream: `AV/ReferenceTriggers.tsx`; `AV/AgentThread.refs.test:219,246` |
| LV-49 | Triggers | A row's parts open in the picker: an issue's blocks, an agent's documents |  | Prototype: Has: a Blocks or Documents control on the row, and ArrowRight and ArrowLeft. Upstream: `AV/ReferenceTriggers.tsx:295`; `AV/AgentThread.refs.test:269,381,437` |
| LV-50 | Triggers | A picked agent is written as a mention; in a link's address, as a bare address |  | Prototype: Has: the box shows the pick as its words (`@Planner`), and the send writes upstream's mention in their place; a pick whose words are edited goes as typed. Upstream: `AV/ReferenceTriggers.tsx:279`; `AV/AgentThread.refs.test:498,539` |
| LV-51 | Keys | In an open list: arrows move, Enter takes the row, Escape closes, ArrowRight and ArrowLeft open and close parts; safe during an input-method composition |  | Prototype: Has, Safari's confirming Enter included. Upstream: `AV/AgentThread.tsx:363`; `ACP.test:1557`; `AV/AgentThread.refs.test:293,332,358,419,474` |
| LV-52 | Settings | The session's model and thinking level under the box, as its settings frame reports them |  | Prototype: Has: at the right of the one line under the box, each a quiet menu or the value as text (`proto/data/session-settings.ts`). Upstream: `AV/SessionSettings.tsx:147`; `ACP.test:1837` |
| LV-53 | Settings | A model picker, grouped by provider, and a thinking-level picker; a pick sends `/model` or `/effort` |  | Prototype: Has: two quiet menus under the box in shadcn's Model Selector shape (`proto/parts/conversation/picker-menu.tsx`), sent through upstream's `useSessionSwitch`. Upstream: `AV/SessionSettings.tsx:238-329`, `AV/use-session-switch.ts:33`; `ACP.test:2215` |
| LV-54 | Settings | While a switch waits, the pickers and Send hold, and the placeholder says so |  | Prototype: Has. Upstream: `ACP:363,484`; `ACP.test:2252,2815` |
| LV-55 | Settings | A line on the latest switch: the session's reply, its refusal, or no answer after 30 s |  | Prototype: Partly: the line and its timeout are upstream's, above the box; the session's reply is quoted as plain text, not drawn as Markdown. Upstream: `AV/use-session-switch.ts:132-150`; `AV/use-session-switch.test:98-232` |
| LV-56 | Settings | A notice saying why a session offers no picker |  | Prototype: Has: in short ("Set at its terminal", "Settings not reported") and muted at the right of the line under the box, the whole sentence in its tooltip and in the help panel. Upstream: `AV/conversation.ts:386`; `AV/conversation.test:794-851` |
| LV-57 | Settings | A refused or stopped switch says so above the thread |  | Prototype: Has: a danger alert above the box rather than above the thread. Upstream: `ACP:454`; `ACP.test:2327,2359,2383` |
| LV-58 | Keys | Picker keys: arrows step, Enter picks, leaving drops the step |  | Prototype: Has: the menu's own keys (arrows move, Enter picks, Escape closes with no change). Upstream: `AV/SessionSettings.tsx:87`; `AV/SessionSettings.test:213-384` |
| LV-59 | Composer | The machine the session runs on, in the row under the box |  | Prototype: Has: in the line under the box. Upstream: `ACP:538`; `ACP.test:3102` |
| LV-60 | Composer | The session's working directory, in that row |  | Prototype: Has: in that line, in the code face, cut to fit, whole in its tooltip. Upstream: `ACP:549`; `ACP.test:3102` |
| LV-61 | Composer | "Not in the live session list — it may have ended", in that row |  | Prototype: Has: in that line, only from a current list. Upstream: `ACP:528`; `ACP.test:1200` |
| LV-62 | Settings | Context ring: how full the window is, with a panel of the tokens, the window and a warning from 80% |  | Prototype: Has: a ring with the share in the header, in shadcn's Context shape: a card that opens on hover, a press or a touch, with the tokens, the window, a bar and upstream's words, in the danger colour from 80%. Upstream: `dispatch/web/src/components/ContextRing.tsx`; `ACP.test:3126-3188` |
| LV-63 | Composer | A `?` help panel: what `!` does, where `/` runs, what is kept; Escape or a press outside closes it |  | Prototype: Has: in the foot row beside Send, in upstream's words, with the box's hint on the pickers first. Upstream: `AV/MessageBoxHelp.tsx`; `AV/MessageBoxHelp.test:17,48,68` |
| LV-64 | Composer | `!` at the start runs the rest as a shell command in the session |  | Prototype: Has: the line goes as typed and the session runs it; its report takes over the message (LV-21), and the `?` panel says so (LV-63). Upstream: `AV/MessageBoxHelp.tsx:67`, `AV/AgentRuntimeThread.tsx:52` |
| LV-65 | Scroll | The view follows the live end while the reader is there |  | Prototype: Has, through upstream's `useLiveFollow`. Upstream: `AV/use-live-follow.ts`; `AV/use-live-follow.test:261,273` |
| LV-66 | Scroll | A scroll back stops the following, also while a turn streams |  | Prototype: Has, through upstream's `useLiveFollow`. Upstream: `AV/use-live-follow.test:287,472` |
| LV-67 | Scroll | "Jump to latest" with a count of the new turns |  | Prototype: Has: "Jump to latest · N new", counted by upstream's `useLiveFollow`; it fades in, and is the `conversation.jump-to-latest` command, with $mod+ArrowDown and a place in the palette. Upstream: `AV/AgentThread.tsx:600-609`; `AV/use-live-follow.test:328,370` |
| LV-68 | Scroll | The reader's own send takes them back to the live end |  | Prototype: Has: each send the session accepts bumps upstream's own-send count. Upstream: `ACP:321`; `AV/use-live-follow.test:388` |
| LV-69 | Scroll | The reader's place is kept when the transcript rebuilds from a replay (a reconnect, a rotation) |  | Prototype: Has: the replay count reaches upstream's `useLiveFollow`, which keeps the turn read. Upstream: `AV/use-live-follow.ts:274`; `AV/use-live-follow.test:413-558` |
| LV-70 | Scroll | The reader's place is kept across leaving the view and coming back, a sleep included |  | Prototype: Has: the place is kept in upstream's live-view registry and restored on waking. Upstream: `AV/live-views.ts:188`; `AV/use-live-follow.test:585,609,645` |
| LV-71 | Scroll | Floating notices keep clear of the composer and of Jump to latest |  | Prototype: Has: the composer, and the jump while it shows, are foot elements of upstream's `useFootInset`, in the view in front. Upstream: `AV/AgentThread.tsx:534-537` |
| LV-72 | Live views | A view outlives its route: one in front, one lingering 30 s, the rest asleep | untested | Prototype: Has (`proto/shell/live-views.tsx`, on upstream's registry). Upstream: `AV/MountedLiveViews.tsx`; `AV/live-views.test:25-73` |
| LV-73 | Live views | Coming back to a lingering view costs no new watch | untested | Prototype: Has. Upstream: `AV/MountedLiveViews.test:284` |
| LV-74 | Live views | Only the view in front marks replies read, and a failed read mark is retried | untested | Prototype: Has. Upstream: `ACP:311`; `ACP.test:375,406`; `AV/MountedLiveViews.test:328` |
| LV-75 | Live views | A view that throws takes only itself down | untested | Prototype: Has. Upstream: `AV/MountedLiveViews.test:392` |
| LV-76 | Live views | A conversation that cannot be drawn costs the thread only: the header and the composer stay |  | Prototype: Has: a boundary around each turn, so one that cannot be drawn costs that turn only, and upstream's boundary around the turns as the last net; the header and the composer stay. Upstream: `AV/AgentConversationPage.boundary.test:94`, `AV/AgentThread.tsx:540` |
| LV-77 | Live views | An unsent draft, or a pin, keeps a sleeping view's entry | untested | Prototype: Has, through the registry. Upstream: `AV/live-views.test:103,122` |
| LV-78 | Live views | The rail's row says live, live 30s or asleep | untested | Prototype: Has, on the sidebar's pinned row. Upstream: `AV/live-views.ts:143` |
| LV-79 | Live views | The stream connects, goes live on the session's answer and reconnects; two views share one socket | untested | Prototype: Has, through upstream's hook. Upstream: `AV/useAgentStream.ts`; `ACP.test:1302,1405` |

## What upstream's live view does not have

Three of the examples to check are not upstream features, so they are no gap:
- **Copy.** Upstream's live view has no copy control. The prototype adds Copy ID and Copy title in its bar, and a quiet Copy under each turn that is not the reader's.
- **Edit or delete of a turn.** Upstream offers neither here. It only marks a stored message its author edited or deleted elsewhere (LV-23).
- **Pictures.** Upstream's live composer takes no paste or upload. It only draws the pictures a person's message already holds (LV-22).

The prototype also shows a time on each turn, which upstream does not: on someone else's line, and as a tooltip over the agent's line and the reader's bubble.

## What is still missing

No feature is missing. The partly rebuilt rows say what each lacks in its note.
