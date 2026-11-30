# Projects parity: upstream's priorities and project pages against the fork's

The behaviours of upstream's Priorities page (`/priorities`) that the fork's Priorities page keeps.
The list was read from upstream's `features/priorities/PrioritiesPage.tsx`, `PrioritiesTable.tsx`, `priorities-columns.tsx`, `priorities-model.ts`, `priority-table-view.ts` and `NewPriority.tsx`, and their tests.
The logic stays upstream's (the counts, the order's moves, the view in the address, the writes and their kept texts); the fork draws the list, its header and its peek.
The two fault lists are upstream's Issues table, mounted and repainted, so their own items are upstream's tests.

`scripts/check-parity.ts` holds this list to the tests. Each row of a rebuilt region gets a test whose name starts with its ID.

| Region | Rebuilt |
| --- | --- |
| Priorities list | yes |

| ID | Region | Item | Mark | Note |
| --- | --- | --- | --- | --- |
| PRL-1 | Priorities list | One heading, "Priorities", heads the page, and the document's title is "Priorities · Dispatch" | | |
| PRL-2 | Priorities list | Three tabs, each with its one count: the priorities, the work active under no priority, and the priority work in backlog or icebox; the title carries no count | changed | FR3: the tabs are links in a `nav` named "Priorities views", not a tab list named "Priorities page", and the first reads "Order", since a tab never repeats the title; below 768 px the faults read "No priority" and "Backlog, icebox" in a strip under the header, so the title is never cut |
| PRL-3 | Priorities list | Choosing a tab writes `?tab=` with a push, so Back returns to the tab before, and every other key of the address stays | | |
| PRL-4 | Priorities list | A click on the tab already chosen adds no entry to the history | | |
| PRL-5 | Priorities list | An address that names a fault's tab opens on it | | |
| PRL-6 | Priorities list | An unknown `?tab=` opens on the priorities and leaves the address by a replace, every other key kept | | |
| PRL-7 | Priorities list | Only the chosen tab draws its content | changed | The tabs are links, so there is no `tabpanel`: the page draws the chosen tab's content alone |
| PRL-8 | Priorities list | The no-priority list asks the issue listing for the issues advancing none, in the in-flight statuses, open only; the backlog-or-icebox list for those whose own row advances one, in backlog or icebox, with the move | | |
| PRL-9 | Priorities list | Each fault list opens with Key, Title, Status, Claimed by, Updated and Project, the backlog list with Advances and Moved there and Updated hidden | inside | each fault table asks the issue listing for its statuses, and the backlog-or-icebox one for the move |
| PRL-10 | Priorities list | A column a reader shows on a fault list stays shown across a tab switch and a redraw | inside | a Priority column shown on a fault list stays shown across a tab switch and the page drawn again |
| PRL-11 | Priorities list | A fault row tells no reader that an issue nobody claims is claimed | inside | a fault row tells no reader that an issue nobody claims is claimed |
| PRL-12 | Priorities list | One row per priority, in the order the server answers, its place read "#N" | | |
| PRL-13 | Priorities list | Each row is named "#N title" and is a link to the priority's own page, where it is renamed; it is no field | | |
| PRL-14 | Priorities list | The title wraps whole, with no cut | changed | LR1: a row is one 36 px line, so the title truncates and the link's name holds it whole |
| PRL-15 | Priorities list | A row shows the start of its description in plain words, at most 400 characters, its references read as names, with the whole excerpt as its tooltip | changed | LR1: the excerpt is one muted line after the title, cut at the row's end, not two clamped lines under it |
| PRL-16 | Priorities list | The owner is free text, drawn as written, not a person | | |
| PRL-17 | Priorities list | A row counts the work Active, in Triage or Todo, and in Backlog or icebox, each named; a count of 0 shows "0", muted | changed | The counts are glyphs with their numbers at the row's end, named by their headers, not columns under header words |
| PRL-18 | Priorities list | What closed in the last 7 days opens hidden and shows when the reader asks, which this reader keeps | changed | The Display menu's Columns show or hide each part of the row, not a table's Columns control |
| PRL-19 | Priorities list | The newest event is a time, or "Never" when nothing under the priority has moved | | |
| PRL-20 | Priorities list | A pager counts the rows ("3 of 3 priorities") in pages of 50 | changed | A list draws every row, as the fork's lists do (LR11 draws Show more only past a read's page); there are dozens of priorities at most |
| PRL-21 | Priorities list | The list sorts by any column, ascending or descending, in `p.sort`; the one order, ascending, writes nothing | changed | The sort is in the Display menu, as the fork's lists sort, not on a column's header |
| PRL-22 | Priorities list | A Group by of Owner or Newest event, with counted, collapsible groups, in `p.group` | changed | Not drawn: the list is one ranked order, which a grouping would hide; an address's `p.group` stays in it untouched |
| PRL-23 | Priorities list | Column filters on Owner, Newest event and the title, with counts, in `p.f.*` | changed | Not drawn: the search finds a priority by its title or owner; an address's `p.f.*` stays in it untouched |
| PRL-24 | Priorities list | "Search priorities" finds a priority by its title or owner, in `p.q`, and a list it narrows to nothing says "No priorities match these filters." | | |
| PRL-25 | Priorities list | Below 768 px a row keeps its place, its title and its newest event | changed | Upstream names the owner and the counts in a line under the title; the fork's row is one line, and the peek holds them |
| PRL-26 | Priorities list | A row opens in place and shows its whole description; it shows no work, and no work is read | changed | The row opens in the peek (`?item=`), as every fork list's does, beside the list: its properties, then the description |
| PRL-27 | Priorities list | A person writes the description in the open row's editor, which says none is written over an empty editor, and saves naming the text it was made on | | |
| PRL-28 | Priorities list | Another person's description arriving while the reader writes keeps the reader's text beside the editor, with Use my text and Keep their text | inside | a description written on an open row once the page read another person's, before the editor took it in, names the description the editor started from, and is offered once |
| PRL-29 | Priorities list | The reader's text kept for a priority whose editor is not drawn stands above the list, "Description of #N, changed by another person", and Use my text writes it over the description the page reads | | |
| PRL-30 | Priorities list | A refused description of a priority no editor draws stays on the shell's line until its editor is drawn | inside | a refused description of a row the table does not draw stays on the shell's line, the row drawn again takes it, and a refused title stays there |
| PRL-31 | Priorities list | A person drags a row by its grip onto another, which writes `rank: {before}` moved up and `{after}` moved down; the drag carries the id as text with a move, and the drop is the row's | | |
| PRL-32 | Priorities list | The up and down arrows on the focused grip move the priority one place, and not the list's highlight | | |
| PRL-33 | Priorities list | The grip is named "Move #N title: drag it, or press the up and down arrows", and is drawn only for a person while the list shows the one order with no search | | |
| PRL-34 | Priorities list | `j` and `k` walk the rows, and Enter opens the priority's page with a push | | |
| PRL-35 | Priorities list | `x` selects nothing: the list has no selection | | |
| PRL-36 | Priorities list | A person's New priority opens a one-line form: its title, trimmed and at most an issue title's length, Add priority, which waits for a title, and Cancel | | |
| PRL-37 | Priorities list | Only a person sees New priority, the grip and a description to write; any other reader sees the same rows without them | | |
| PRL-38 | Priorities list | With no priority the page says the server's sentence, and offers a person New priority | | |
| PRL-39 | Priorities list | The rows and counts read upstream's priorities read, so a refresh of it, as an event makes, draws them again | | |
| PRL-40 | Priorities list | The page carries no estimate, forecast, percentage or written status | | |
