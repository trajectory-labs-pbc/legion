# Agents list parity: upstream's filter bar and broadcast composer against the fork's

The behaviours of the filter bar and the broadcast composer of upstream's Agents page (`/agents`) that the fork's Agents page keeps, each rebuilt.
The list was read from upstream's `features/agents/AgentsPage.tsx`, `agent-search.ts` and `keyboard.ts`.

`scripts/check-parity.ts` holds this list to the tests. Each row of a rebuilt region gets a test whose name starts with its ID.

| Region | Rebuilt |
| --- | --- |
| Filters | yes |
| Keys | yes |
| Broadcast | yes |

| ID | Region | Item | Mark | Note |
| --- | --- | --- | --- | --- |
| AGT-1 | Filters | `?machine=` takes a comma list of hosts and keeps the agents on any of them. | | |
| AGT-2 | Filters | `?role=` takes a comma list of roles and keeps the agents that hold any of them. | | |
| AGT-3 | Filters | The groups picked keep the agents in any of them. | changed | Upstream keeps the groups in the page's state; the fork writes them to `?group=`, so a reload and a link keep them. |
| AGT-4 | Filters | `?q=` keeps the agents whose title, directory, machine, session or open ask's issue hold every word, in any case. | | |
| AGT-5 | Filters | A search box shows `?q=`, and each keystroke writes it over the address entry. | | |
| AGT-6 | Filters | Group, Machine and Role each list their values and take several at once. | changed | The fork's three fields share one Filter menu (`f`), as Linear's, where upstream draws a multi-select for each; each value adds how many live agents hold it. |
| AGT-7 | Filters | A value the address names that no live agent holds is listed, so it can be unticked. | | |
| AGT-8 | Filters | A box over a field's values narrows them by what is typed, and says "No machine matches that." when nothing does. | changed | The fork draws the box only over a list of more than seven values; a shorter one is read at a glance. |
| AGT-9 | Keys | `/` moves the focus to the search box; off the page it opens the palette. | | |
| AGT-10 | Broadcast | The composer's Send sends the broadcast, and refuses while it reaches nobody. | changed | Upstream binds no key to it; the fork's Send also takes `$mod+Enter`, as the answer boxes' Send does, since Enter starts a new line of the message. |
| AGT-11 | Broadcast | A late send's Stop trying, once pressed, reads Stopping…, takes no press and stays in the tab order, described by "The attempt already sent is still out." | | |
| AGT-12 | Broadcast | The message box says what a pick writes there, in the broadcast box's words (`dispatchWritingBox("broadcast", "broadcast")`). | | |
| AGT-13 | Broadcast | A group's header says how many of its rows are selected, while any is. | changed | LR5: the count shows once, in the selection bar, which also says how many selected a filter hides or the list no longer holds; no group header says one. |
| AGT-14 | Broadcast | With nothing selected, every matching row can be selected at once. | changed | Upstream draws a header checkbox for it. The fork draws none: its lists select as LR5 says, so with nothing selected `$mod+a` and the palette's Select all do it, and the selection bar's Select all once one is. |
| AGT-15 | Broadcast | The composer links each agent it names to its live view: beside its chip, and in the Excluded and Aside lines. | changed | RF1: the chip's name is the link, and its remove mark sits inside the chip, so no arrow sits beside it. |
| AGT-16 | Broadcast | A refused Send stays in the tab order, refused (`aria-disabled`) and described by why. | | |
| AGT-17 | Broadcast | A send's row shows its message's first line, and gives a pointer the whole message. | | |
