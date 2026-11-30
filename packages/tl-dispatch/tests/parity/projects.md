# Projects parity: upstream's priorities and project pages against the fork's

The behaviours of upstream's Priorities page (`/priorities`) that the fork's Priorities page keeps.
The list was read from upstream's `features/priorities/PrioritiesPage.tsx`, `PrioritiesTable.tsx`, `priorities-columns.tsx`, `priorities-model.ts`, `priority-table-view.ts` and `NewPriority.tsx`, and their tests.
The logic stays upstream's (the counts, the order's moves, the view in the address, the writes and their kept texts); the fork draws the list, its header and its peek.
The two fault lists are upstream's Issues table, mounted and repainted, so their own items are upstream's tests.

The rest of the projects surface, read against upstream so its rebuild can be planned: the single Priority page, `/priorities/:id`, against `PriorityPage.tsx`, `PriorityDescription.tsx` and `PriorityMargin.tsx`; the project page, `/projects/:key`, against `features/project/ProjectPage.tsx`, `IssueBoard.tsx`, `IssueFilters.tsx` and `DocumentList.tsx`; and upstream's `IssuesTable.tsx`, which the project page's List and the Priorities pages' tables share.
In those regions each row says what upstream does, and its note says what the fork lacks or does instead.

The plan for them:

- The issues table is not rebuilt. The project page's List and the Priorities pages' tables mount upstream's IssuesTable, repainted, inside the fork's frame and header, so the ITB rows hold by upstream's own code.
- The project page is rebuilt around upstream's widgets: its header, tabs, address rules and List/Board switch (`v`) are the fork's, and its List, filters, board and documents are upstream's, mounted and repainted, so their rows hold by upstream's own code.
- The single Priority page is the fork's page around upstream's widgets. Its header, states, keys and regions are the fork's, drawn over upstream's logic and reads.
  A writer's title and owner are upstream's InPlaceField and a writer's description is upstream's PriorityDescription, mounted and repainted, so the "Fields", "Description editor" and "Writes in the fields" rows hold by upstream's own code.
  The work list is upstream's IssuesTable and the margin upstream's PriorityMargin, mounted; the "Open in" links above the table and its address under `w` are the fork's ("Work frame").

`scripts/check-parity.ts` holds this list to the tests. Each row of a rebuilt region gets a test whose name starts with its ID.

| Region | Rebuilt |
| --- | --- |
| Priorities list | yes |
| Priorities list: open items | no |
| Priority: Header | yes |
| Priority: Fields | no |
| Priority: Description | no |
| Priority: Description editor | no |
| Priority: Work | no |
| Priority: Work frame | no |
| Priority: Margin | no |
| Priority: Writes | no |
| Priority: Writes in the fields | no |
| Priority: States | yes |
| Priority: Keys and accessibility | yes |
| Priority: Live | no |
| Priority: Issue page | no |
| Project: Routing | yes |
| Project: States | yes |
| Project: Header | yes |
| Project: Tabs | yes |
| Project: Issues view | yes |
| Project: Filters | no |
| Project: Board | no |
| Project: Cards | no |
| Project: Moves | no |
| Project: Question and dialogs | no |
| Project: Keys | no |
| Project: Documents | no |
| Project: Live | no |
| Project: Peek | no |
| Issues table: Columns | no |
| Issues table: Sort | no |
| Issues table: Groups | no |
| Issues table: Collapse | no |
| Issues table: Search | no |
| Issues table: Filters | no |
| Issues table: Column choice and widths | no |
| Issues table: Address | no |
| Issues table: Storage | no |
| Issues table: Selection | no |
| Issues table: Keys | no |
| Issues table: Row actions | no |
| Issues table: Bulk actions | no |
| Issues table: Epic actions | no |
| Issues table: Recovery | no |
| Issues table: Edits | no |
| Issues table: States | no |
| Issues table: Live and data | no |
| Issues table: Scale | no |
| Issues table: Accessibility | no |
| Issues table: Scoped tables | no |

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
| PRL-41 | Priorities list: open items | Each empty fault list says its own sentence; narrowed by a search or filter, it says "No issues match these filters." | | Upstream's Issues table, mounted for the fault lists; no test of the fork's holds it yet. |
| PRL-42 | Priorities list: open items | A fault list's titles wrap up to eight lines, and its status bar's names stand in a legend under it. | | Upstream's Issues table, mounted for the fault lists; no test of the fork's holds it yet. |
| PRL-43 | Priorities list: open items | Each fault list keeps its view in the address under its own prefix (`n.` and `k.`). | | Upstream's Issues table, mounted for the fault lists; no test of the fork's holds it yet. |
| PRL-44 | Priorities list: open items | A refused title always stays on the shell's line. | | Not checked against the rebuilt list yet. |
| PRL-45 | Priorities list: open items | Loading draws a skeleton labelled "Loading priorities". | | Not checked against the rebuilt list yet. |
| PRL-46 | Priorities list: open items | A failed read says "Could not load the priorities." with Retry. | | Not checked against the rebuilt list yet. |
| PRL-47 | Priorities list: open items | The list's view survives a tab switch: what a reader set on the priorities is there when they come back to the tab. | | Not checked against the rebuilt list yet. |
| PRL-48 | Priorities list: open items | The table is named "Priorities table", in a section named "Priorities". | | Not checked against the rebuilt list yet. |
| PRP-1 | Priority: Header | The breadcrumb's "Priorities" link leads back to `/priorities` over the page, its failure and its not-found state. | changed | Upstream draws a link "‹ Priorities" above the header and as the not-found state's action, and none over the failure. |
| PRP-2 | Priority: Header | The title is the page's h1, whole and wrapping, and its accessible name is the title alone. | | |
| PRP-3 | Priority: Header | The header shows no order and no counts: no "#2", and no Active, Triage or Backlog counts. | | |
| PRP-4 | Priority: Header | No tab strip, no version control, no delete. | | |
| PRP-5 | Priority: Fields | A writer opens the title for editing by click, focus, Enter or Space. | | Upstream's InPlaceField, mounted for a writer and repainted. |
| PRP-6 | Priority: Fields | An opened title takes focus with the cursor at the end, keeps the heading's type, and wraps and grows so nothing below moves. | | Upstream's InPlaceField, mounted for a writer and repainted. |
| PRP-7 | Priority: Fields | The title saves 500 ms after typing stops, on blur, and on Enter, which leaves; there is no Save button. | | Upstream's InPlaceField, mounted for a writer and repainted. |
| PRP-8 | Priority: Fields | The Enter that ends an input-method composition neither writes nor leaves. | | Upstream's InPlaceField, mounted for a writer and repainted. |
| PRP-9 | Priority: Fields | Unsaved typing is written once when the field is removed or on pagehide. | | Upstream's InPlaceField, mounted for a writer and repainted. |
| PRP-10 | Priority: Fields | Only changed, trimmed text is written; leaving without typing writes nothing. | | Upstream's InPlaceField, mounted for a writer and repainted. |
| PRP-11 | Priority: Fields | An emptied title writes nothing, and on leaving the old title comes back. | | Upstream's InPlaceField, mounted for a writer and repainted. |
| PRP-12 | Priority: Fields | The title holds at most `ISSUE_TITLE_MAX` characters, and pasted line breaks are dropped. | | Upstream's InPlaceField, mounted for a writer and repainted. |
| PRP-13 | Priority: Fields | A writer's owner is a chip button "Owner `<name>`". | | Upstream's InPlaceField, mounted for a writer and repainted. |
| PRP-14 | Priority: Fields | A writer's chip of an empty owner says "Who holds it". | | Upstream's InPlaceField, mounted for a writer and repainted. |
| PRP-15 | Priority: Fields | The owner chip opens a combobox "Owner" that suggests every owner the priorities name ("No owner" among them while a priority has none) and accepts new text. | | Upstream's InPlaceField, mounted for a writer and repainted. |
| PRP-16 | Priority: Fields | The owner saves as the title does (500 ms after typing stops, on leaving, on Enter), with no conflict check, and the chip shows it; its kept texts live in the field and go with it. | | Upstream's InPlaceField, mounted for a writer and repainted. |
| PRP-17 | Priority: Fields | The owner's conflict notice sits on its own line under the chips. | | Upstream's InPlaceField, mounted for a writer and repainted. |
| PRP-18 | Priority: Description | The description shows as rendered markdown. | | Upstream's PriorityDescription draws it for every reader until the read view is rebuilt. |
| PRP-19 | Priority: Description | `dispatch://` references and issue keys show as links. | | Upstream's PriorityDescription draws it for every reader until the read view is rebuilt. |
| PRP-20 | Priority: Description | The description is drawn from the server's `description_tree`, with no parse on the page. | | Upstream's PriorityDescription draws it for every reader until the read view is rebuilt. |
| PRP-21 | Priority: Description | An empty description reads "No description is written." to a reader, and "… Write one below." to a writer, above an empty editor. | | Upstream's PriorityDescription draws it for every reader until the read view is rebuilt. |
| PRP-22 | Priority: Description | The description is in a card under a toggle ("Description" / "Description, closed"), open at first. | | Upstream's PriorityDescription draws it for every reader until the read view is rebuilt. |
| PRP-23 | Priority: Description editor | A writer edits it in place in the documents' editor (textbox "Description"), with no edit mode and no Save. | | Upstream's PriorityDescription, mounted for a writer and repainted. |
| PRP-24 | Priority: Description editor | An edit saves as markdown 500 ms after typing, on blur, once on pagehide and on close; opening and leaving saves nothing. | | Upstream's PriorityDescription, mounted for a writer and repainted. |
| PRP-25 | Priority: Description editor | Selecting text offers no Comment, Suggest or Ask, and there are no comment or suggestion marks. | | Upstream's PriorityDescription, mounted for a writer and repainted. |
| PRP-26 | Priority: Description | A reader who may not write sees the same editor, read-only (`aria-readonly`). | | Upstream's PriorityDescription draws it for every reader until the read view is rebuilt. |
| PRP-27 | Priority: Description editor | Tab moves from the toggle into the editor, whose box shows a focus ring. | | Upstream's PriorityDescription, mounted for a writer and repainted. |
| PRP-28 | Priority: Description | A description the server cannot parse as markdown is read-only for everyone, drawn from the tree, with a line that says so. | | Upstream's PriorityDescription draws it for every reader until the read view is rebuilt. |
| PRP-29 | Priority: Description | A text the editor cannot render shows "This description could not be drawn: `<reason>`". | | Upstream's PriorityDescription draws it for every reader until the read view is rebuilt. |
| PRP-30 | Priority: Description editor | A writer's editor has the reference picker and its hint; a read-only reader has neither. | | Upstream's PriorityDescription, mounted for a writer and repainted. |
| PRP-31 | Priority: Description | While a kept text exists, the description and its notice stay visible even with the toggle closed. | | Upstream's PriorityDescription draws it for every reader until the read view is rebuilt. |
| PRP-32 | Priority: Work | The work lists the issues that advance this priority across every project. | | Upstream's Issues table, mounted and repainted. |
| PRP-33 | Priority: Work | The table reads the open issues (`open: true`), and the whole listing once its status filter asks for done ones; the "Open in" links group the open ones. | | Upstream's Issues table, mounted and repainted. |
| PRP-34 | Priority: Work | Clicking a row opens its issue. | | Upstream's Issues table, mounted and repainted. |
| PRP-35 | Priority: Work | The table opens with Key, Title, Status and Project, and the other columns hidden. | | Upstream's Issues table, mounted and repainted. |
| PRP-36 | Priority: Work | A Columns menu offers Claimed by, Updated, Priority, Queue, Epic, Assignee and Advances (by priority title). | | Upstream's Issues table, mounted and repainted. |
| PRP-37 | Priority: Work | Titles wrap to eight lines, and a longer one ends in "…" with a tooltip; Key, Project and Status are as wide as their contents. | | Upstream's Issues table, mounted and repainted. |
| PRP-38 | Priority: Work | A status bar above the table counts the issues by status, with a legend. | | Upstream's Issues table, mounted and repainted. |
| PRP-39 | Priority: Work | Row checkboxes ("Select CORE-1") and a selection bar with Start. | | Upstream's Issues table, mounted and repainted. |
| PRP-40 | Priority: Work frame | Filters, search, sort and pages are kept in the address under the `w` prefix. | | Not checked against the rebuilt page yet. |
| PRP-41 | Priority: Work frame | Each project with work gets "Open in `<PROJECT>`", a link to its table filtered to these issues (`?only=…&onlyLabel=<title>&nofilter=1`). | | Not checked against the rebuilt page yet. |
| PRP-42 | Priority: Work | With no work, the list shows an empty message. | | Upstream's Issues table, mounted and repainted. |
| PRP-43 | Priority: Work | Placeholder rows while loading, and "Could not load …" with Retry on failure. | | Upstream's Issues table, mounted and repainted. |
| PRP-44 | Priority: Margin | A margin "Margin" beside the page, 280 px on large screens and under the page with a line above it below them, holds only the history. | | Upstream's PriorityMargin, mounted as it stands. |
| PRP-45 | Priority: Margin | The history lists what happened, newest first, each entry with who and when (`GET /priorities/{id}/history`). | | Upstream's PriorityMargin, mounted as it stands. |
| PRP-46 | Priority: Margin | Entries read in plain words ("related the issue X", "wrote the title “…”", "moved the order", "ended this priority", …). | | Upstream's PriorityMargin, mounted as it stands. |
| PRP-47 | Priority: Margin | Setting who may see the priority gets no entry. | | Upstream's PriorityMargin, mounted as it stands. |
| PRP-48 | Priority: Margin | Each day is named once, as a heading above that day's newest entry. | | Upstream's PriorityMargin, mounted as it stands. |
| PRP-49 | Priority: Margin | Back-to-back writes of one field by one actor fold into one entry; another field, another actor or another session of the same person breaks the run, and relation entries never merge. | | Upstream's PriorityMargin, mounted as it stands. |
| PRP-50 | Priority: Margin | "Loading what happened" while loading, and an alert "Could not load what happened to this priority." on failure. | | Upstream's PriorityMargin, mounted as it stands. |
| PRP-51 | Priority: Writes | Edit controls show only for a person who may write (`useIsHuman`); anyone else reads. | | Not checked against the rebuilt page yet. |
| PRP-52 | Priority: Writes | One priority's changes are sent in order. | | Not checked against the rebuilt page yet. |
| PRP-53 | Priority: Writes | Title and description saves name the text they replace, and Dispatch refuses a stale one (409 `PRIORITY_CHANGED`). | | Not checked against the rebuilt page yet. |
| PRP-54 | Priority: Writes | The pending-changes indicator names each save ("Rename the priority “X” to “Y”", …). | | Not checked against the rebuilt page yet. |
| PRP-55 | Priority: Writes in the fields | The reader's own save coming back changes nothing they see, and an older read never undoes newer typing. | | Upstream's InPlaceField and PriorityDescription hold it, mounted. |
| PRP-56 | Priority: Writes in the fields | Another person's change during unsaved typing shows their change, stops the pending save and keeps the reader's text in a notice. | | Upstream's InPlaceField and PriorityDescription hold it, mounted. |
| PRP-57 | Priority: Writes in the fields | The notice is an alert "`<Field>`, changed by another person" with "Use my text" and "Keep their text", several kept texts newest first. | | Upstream's InPlaceField and PriorityDescription hold it, mounted. |
| PRP-58 | Priority: Writes in the fields | The title's notice sits outside the heading, and the field and heading point to it (`aria-describedby`). | | Upstream's InPlaceField and PriorityDescription hold it, mounted. |
| PRP-59 | Priority: Writes in the fields | "Use my text" restores and saves at once; "Keep their text" drops it and saves nothing. | | Upstream's InPlaceField and PriorityDescription hold it, mounted. |
| PRP-60 | Priority: Writes | A save refused as stale offers the reader's text beside the field after a reread, with nothing on the indicator and no Retry. | | Not checked against the rebuilt page yet. |
| PRP-61 | Priority: Writes | Kept texts survive leaving and reloading: on leaving they move to the pending-changes indicator, and coming back shows them again. | | Not checked against the rebuilt page yet. |
| PRP-62 | Priority: Writes | A page that shows no priority leaves refused saves on the indicator. | | Not checked against the rebuilt page yet. |
| PRP-63 | Priority: Writes in the fields | If the server later shows the kept text saved, it goes away. | | Upstream's InPlaceField and PriorityDescription hold it, mounted. |
| PRP-64 | Priority: Writes | A save that failed for another reason keeps the text and is not resent, with Retry on the indicator; a newer success clears older stopped saves. | | Not checked against the rebuilt page yet. |
| PRP-65 | Priority: States | "Loading the priority" placeholder while loading. | | |
| PRP-66 | Priority: States | A failure says "Could not load the priority." with Retry; a refusal for good (403, 404) says why, with no Retry. | changed | Upstream offers Retry on every failure. |
| PRP-67 | Priority: States | An unknown id says "No priority of that id is written." with the link back. | | |
| PRP-68 | Priority: States | Moving from one priority's page to another redraws from scratch. | | |
| PRP-69 | Priority: Keys and accessibility | On the work rows `j` and `k` move, `x` selects and Enter opens. | | |
| PRP-70 | Priority: Keys and accessibility | The work is a region "Work advancing this priority". | | |
| PRP-71 | Priority: Keys and accessibility | The description is a section "Description". | | |
| PRP-72 | Priority: Live | Another person's change to the title, owner or description appears when live updates refresh the priorities. | | Not checked against the rebuilt page yet. |
| PRP-73 | Priority: Live | The work refreshes when an issue's priorities, status or parent change. | | Not checked against the rebuilt page yet. |
| PRP-74 | Priority: Issue page | The issue page's priority line (chips and picker) links each chip to `/priorities/<id>`. | | Upstream's issue page, mounted; its chip opens the fork's page. |
| PRP-75 | Priority: Header | The document's title is "`<title>` · Dispatch". | changed | Upstream sets none. |
| PRP-76 | Priority: Header | A reader who may not write reads the title as a record's title, which no click, focus or key opens. | changed | Upstream draws a plain h1 in its own heading type. |
| PRP-77 | Priority: Header | A reader who may not write reads the owner as a property "Owner" with its name, or "No owner". | changed | Upstream draws a chip "Owner `<name>`", or "No owner" alone. |
| PRJ-1 | Project: Routing | The bare `/projects/:key` opens on Architecture when the project has a source, by one read of the source list, forwarding nothing. | | |
| PRJ-2 | Project: Routing | With no source, the bare path is replaced by `/issues`, and the filter query string goes with it. | | |
| PRJ-3 | Project: Routing | A failed source read shows "Could not load this project's architecture sources." with Retry, never a silent fall back to Issues. | changed | The Architecture tab stays while the read has failed, beside Issues and Documents. |
| PRJ-4 | Project: Routing | `/architecture` draws nothing while the source read is pending. | changed | The fork draws the header and still rows there. |
| PRJ-5 | Project: Routing | A direct link to `/architecture` on a project with no source shows Not found. | | |
| PRJ-6 | Project: States | An unknown project key shows "Page not found". | | |
| PRJ-7 | Project: States | "Loading project…" while the project list loads. | changed | The fork's header names the key, over still rows. |
| PRJ-8 | Project: States | A failed project read shows "Could not load this project." | changed | The fork says "Could not load this project." under the header, with Retry (a reason and no Retry on 403 and 404). |
| PRJ-9 | Project: Board | The board's states: "Loading board", "Could not load board.", "No issues in this project." and "No issues match these filters." | | Upstream's board, mounted and repainted; the List's states are upstream's Issues table's (ITB). |
| PRJ-10 | Project: Header | The document title is "KEY · Name · Dispatch", or "Not found · Dispatch". | changed | While the projects load, the title is "KEY · Dispatch". |
| PRJ-11 | Project: Header | The h1 shows the name; a long name truncates and keeps the name as a title tooltip. | changed | The title truncates first, as in every fork header, with no tooltip; the page's section is named by the whole name. |
| PRJ-12 | Project: Header | A key chip beside the name links to the Issues tab. | | |
| PRJ-13 | Project: Header | A "Blocked on you · N" pill links to the Inbox; it counts only the reader's open asks on this project and hides at zero. | changed | The count is the needs-you mark, and below 768 px the words "Blocked on you" are read, not shown. |
| PRJ-14 | Project: Header | On a phone the header wraps, with the tabs on their own line; from `md` it is one strip, and the title gives way first. | changed | The fork's header is one 44 px row: below 768 px its tabs stand in a strip under it and its controls are glyphs. It adds an "N of M done" bar, its words alone below 768 px. |
| PRJ-15 | Project: Tabs | A "Project" tablist with Issues and Documents, and Architecture first when there is a source. | changed | The fork's tabs are links in a nav named `<name> views`. |
| PRJ-16 | Project: Tabs | The active tab is `aria-selected`, and the panels are tabpanels labelled by their tab. | changed | The fork's tabs are links with `aria-current="page"` and no tab roles. |
| PRJ-17 | Project: Tabs | Choosing a tab moves to `/issues`, `/documents` or `/architecture`. | | |
| PRJ-18 | Project: Tabs | The header is the same on every tab. | | |
| PRJ-19 | Project: Issues view | Issues shows the List (the Issues table) by default. | | |
| PRJ-20 | Project: Issues view | A List / Board button pair (`aria-pressed`, legend "Issue view") on Issues only. | changed | From 768 px the buttons show their words, below it their glyphs. |
| PRJ-21 | Project: Issues view | `v` toggles List and Board on Issues, and does nothing on other tabs or in a text field. | | |
| PRJ-22 | Project: Issues view | The view choice is saved per signed-in user (`project.issue-view`), not while the identity is pending. | | |
| PRJ-23 | Project: Issues view | A "Show / Hide Icebox & Done" toggle, on Board only, saved per user. | changed | A "Show Icebox & Done" check in the Display menu, on Board only. |
| PRJ-24 | Project: Issues view | A "Show / Hide lanes" toggle, on Board only, saved per user. | changed | A "Show lanes" check in the Display menu, on Board only. |
| PRJ-25 | Project: Filters | A "Filters · N active" button (`aria-expanded`, `aria-controls`) opens and closes the controls. | | Upstream's filters, mounted over the Board and repainted. |
| PRJ-26 | Project: Filters | The open state is saved per login (`project.issue-filters`); the controls open only when filters are active, then stay as left. | | Upstream's filters, mounted over the Board and repainted. |
| PRJ-27 | Project: Filters | A removable chip per active filter ("Remove Label: x filter", Search, Needs you, Unread, Unclaimed). | | Upstream's filters, mounted over the Board and repainted. |
| PRJ-28 | Project: Filters | A Labels multi-select over the project's labels, sorted, with "No labels yet." and "Search labels", writes `?label=` per label, and offers "Clear labels". | | Upstream's filters, mounted over the Board and repainted. |
| PRJ-29 | Project: Filters | Labels must all match, applied by the server, and the board draws the labelled list once that read answers. | | Upstream's filters, mounted over the Board and repainted. |
| PRJ-30 | Project: Filters | A search box "Search issues" (`?q=`) matches trimmed text against the key or title, ignoring case. | | Upstream's filters, mounted over the Board and repainted. |
| PRJ-31 | Project: Filters | The search is capped at `SEARCH_QUERY_MAX`, and a long `?q=` is cut on a whole code point. | | Upstream's filters, mounted over the Board and repainted. |
| PRJ-32 | Project: Filters | A Needs you chip (`?needs-you=1`) keeps the issues with open asks. | | Upstream's filters, mounted over the Board and repainted. |
| PRJ-33 | Project: Filters | An Unread chip (`?unread=1`) keeps the issues with events past the reader's last read. | | Upstream's filters, mounted over the Board and repainted. |
| PRJ-34 | Project: Filters | An Unclaimed chip (`?unclaimed=1`) keeps unclaimed issues and issues whose claim can be taken, and reads the agent registry only while it is on. | | Upstream's filters, mounted over the Board and repainted. |
| PRJ-35 | Project: Filters | When the agent list cannot be read, a status line says every claim counts as held. | | Upstream's filters, mounted over the Board and repainted. |
| PRJ-36 | Project: Filters | Every filter is read from and written to the address with a replace, so a filtered view survives a reload. | | Upstream's filters, mounted over the Board and repainted. |
| PRJ-37 | Project: Filters | List and Board share one filter state in the address; `?status=` belongs to the table and is not counted or chipped. | | Upstream's filters, mounted over the Board and repainted. |
| PRJ-38 | Project: Board | Nine status columns in lifecycle order, each header a status pill and a count of visible cards; an empty column shows a dashed "Nothing here" drop area. | | Upstream's board, mounted and repainted. |
| PRJ-39 | Project: Board | Icebox and Done fold into narrow rails "`<Status>` (collapsed)" with counts and no cards, which still accept drops. | | Upstream's board, mounted and repainted. |
| PRJ-40 | Project: Board | With the edges shown, all nine columns are full. | | Upstream's board, mounted and repainted. |
| PRJ-41 | Project: Board | Swimlanes by priority, P0 to P3 then "No priority", each "`<P>` lane" with a count and its own nine columns. | | Upstream's board, mounted and repainted. |
| PRJ-42 | Project: Board | The board scrolls sideways with snapping, which is off while dragging. | | Upstream's board, mounted and repainted. |
| PRJ-43 | Project: Cards | A card is an article named "KEY Title" (tabIndex -1); its title links to the issue, and it has no status pill. | | Upstream's board, mounted and repainted. |
| PRJ-44 | Project: Cards | Each card has a priority select ("Priority of KEY"), disabled in Done. | | Upstream's board, mounted and repainted. |
| PRJ-45 | Project: Cards | A card shows a claim chip, progress chips, an unreachable-route marker, label pills and an "N open asks" badge. | | Upstream's board, mounted and repainted. |
| PRJ-46 | Project: Cards | An unread dot shows when events are past the reader's last read. | | Upstream's board, mounted and repainted. |
| PRJ-47 | Project: Moves | The whole card is the drag handle: a mouse after 8 px, a finger after 150 ms. | | Upstream's board, mounted and repainted. |
| PRJ-48 | Project: Moves | A drop on a card lands at its place, and on a column or rail at the end; a drop on itself or an unknown target makes no move. | | Upstream's board, mounted and repainted. |
| PRJ-49 | Project: Moves | A drop into another lane changes the priority with the status and rank in one PATCH. | | Upstream's board, mounted and repainted. |
| PRJ-50 | Project: Moves | The card moves at once; the PATCH names the visible neighbours (`rank.before`/`after`), and the status only on a column change. | | Upstream's board, mounted and repainted. |
| PRJ-51 | Project: Moves | Under a filter, hidden cards keep their places and are never neighbours. | | Upstream's board, mounted and repainted. |
| PRJ-52 | Project: Moves | Moves on one board run one at a time, the second from where the first placed its card. | | Upstream's board, mounted and repainted. |
| PRJ-53 | Project: Moves | A list read in flight when a card moves is dropped; a read asked during an unanswered move waits. | | Upstream's board, mounted and repainted. |
| PRJ-54 | Project: Moves | A failed move puts the card back, rereads and alerts: a stale rank says "The board changed while you were moving this card - refreshed, try again.", and anything else gives the server's message. | | Upstream's board, mounted and repainted. |
| PRJ-55 | Project: Moves | A move the reader stopped says it may have been made. | | Upstream's board, mounted and repainted. |
| PRJ-56 | Project: Moves | A move under a label filter also rereads the unfiltered list. | | Upstream's board, mounted and repainted. |
| PRJ-57 | Project: Moves | The click after a drop or a cancelled drag never follows the card's link; clicks elsewhere and the next press still work. | | Upstream's board, mounted and repainted. |
| PRJ-58 | Project: Moves | Lifting a card closes any open hover card. | | Upstream's board, mounted and repainted. |
| PRJ-59 | Project: Moves | A move refused on one project's board is not shown on another project's board. | | Upstream's board, mounted and repainted. |
| PRJ-60 | Project: Question and dialogs | A status move of a card with a parent or an open child runs a dry run first, and the card stays until it answers. | | Upstream's board, mounted and repainted. |
| PRJ-61 | Project: Question and dialogs | A dialog "Move KEY to `<Status>`?" offers "Move them with it", "Keep as it is" and "Cancel"; the status change goes first, then the rank PATCH, and the card is placed with its children. | | Upstream's board, mounted and repainted. |
| PRJ-62 | Project: Question and dialogs | If the rank PATCH after a landed status change is refused, the status stays and the board says it changed. | | Upstream's board, mounted and repainted. |
| PRJ-63 | Project: Question and dialogs | A refused move of a card with no known parent asks the same question. | | Upstream's board, mounted and repainted. |
| PRJ-64 | Project: Question and dialogs | If the board goes away during a check or a question, the move ends and nothing is written. | | Upstream's board, mounted and repainted. |
| PRJ-65 | Project: Question and dialogs | In-page ConfirmDialog and EpicNameDialog replace `window.confirm` and `window.prompt`: they trap focus, Escape closes them and focus returns. The table and the question mount them. | | Upstream's board, mounted and repainted. |
| PRJ-66 | Project: Keys | `j`/`k`/`h`/`l` and the arrows move focus over cards, columns and rails, stopping at the ends; the first key picks the first or last card. | | Upstream's board, mounted and repainted. |
| PRJ-67 | Project: Keys | With lanes on, roving stays in the focused lane, and the first key lands in P0. | | Upstream's board, mounted and repainted. |
| PRJ-68 | Project: Keys | Shift+J/K reorder a card; Shift+H/L move it to the top of the next or previous status, stopping at Triage and Done, and focus follows. | | Upstream's board, mounted and repainted. |
| PRJ-69 | Project: Keys | A "Board announcements" live region says "KEY → Status, position N of M", or "…, closed" for Done, once the card is placed. | | Upstream's board, mounted and repainted. |
| PRJ-70 | Project: Keys | `o` and Enter open the focused card's issue, once. | | Upstream's board, mounted and repainted. |
| PRJ-71 | Project: Keys | `p` focuses the card's priority select. | | Upstream's board, mounted and repainted. |
| PRJ-72 | Project: Keys | `y` copies the card's `dispatch://` reference and Shift+Y its key, announced. | | Upstream's board, mounted and repainted. |
| PRJ-73 | Project: Keys | Escape goes from a control in a card back to the card, then out of the board. | | Upstream's board, mounted and repainted. |
| PRJ-74 | Project: Keys | Space on a card lifts nothing, and the screen-reader instructions name Shift with J/K/H/L. | | Upstream's board, mounted and repainted. |
| PRJ-75 | Project: Documents | The project's own documents list with name, kind, size, issue chip, time, copy button and approval chip. | | Upstream's document list, mounted under the fork's header. |
| PRJ-76 | Project: Documents | New document takes a title alone and opens the new page; a taken name is refused, with `KEY_COMMITTED` handling and a stopped create. | | Upstream's document list, mounted under the fork's header. |
| PRJ-77 | Project: Documents | Upload with an optional summary, by drop or "Choose file", starts at once and shows its status. | | Upstream's document list, mounted under the fork's header. |
| PRJ-78 | Project: Documents | The states "Loading project documents", "Could not load documents." and "No documents yet.", and no remove control. | | Upstream's document list, mounted under the fork's header. |
| PRJ-79 | Project: Live | The project's issue list refreshes from Dispatch's events through the shared query key. | | Upstream's Issues table, mounted. |
| PRJ-80 | Project: Peek | Clicking an issue opens its issue page. | | Upstream's Issues table, mounted. |
| PRJ-81 | Project: Peek | Hovering the issue link shows a preview card (status, labels, asks, priority, spec opening). | | Upstream's Issues table, mounted. |
| ITB-1 | Issues table: Columns | A checkbox column: "Select `<key>`" on each row, and "Select every row on this page" in the header. | | Missing: the fork's rows have no checkbox. |
| ITB-2 | Issues table: Columns | The Priority cell shows the issue's priority. | | |
| ITB-3 | Issues table: Columns | The Queue cell shows "#N", the issue's place in Legion's queue; ties on rank break by created time, and a row with no time goes last. | | Missing: no queue place. |
| ITB-4 | Issues table: Columns | The Key cell links to the issue, shows a preview on hover, and has an unread dot. | | Partly: the key is plain text inside a row that is one link, with no unread dot and no preview. |
| ITB-5 | Issues table: Columns | The title wraps to 2 lines ending in "…", or to 8 lines with the full title as a tooltip. | | Partly: the fork cuts the title to one line. |
| ITB-6 | Issues table: Columns | Under the title: an open-asks badge, progress chips, an unreachable-route marker and a parent link. | | Missing: none of them. |
| ITB-7 | Issues table: Columns | A Status column with a pill. | changed | The fork groups the list by status and leaves the status out of the row; the glyph is in the group header. |
| ITB-8 | Issues table: Columns | An Epic column: "KEY · title", "No epic" or "Unknown epic". | | Missing: no epic. |
| ITB-9 | Issues table: Columns | An Assignee column, "Unassigned" when there is none. | | Partly: the fork draws an avatar at the right, hidden below 768 px, and nothing when unassigned. |
| ITB-10 | Issues table: Columns | A "Created by" column with the creator's live name and state, "Unknown" when there is none. | | Missing: no creator. |
| ITB-11 | Issues table: Columns | A Labels column. | | Missing: no labels. |
| ITB-12 | Issues table: Columns | A "Claimed by" column with the claim chip. | | Missing: no claim. |
| ITB-13 | Issues table: Columns | An "Open asks" column, a badge when the count is above 0. | | Missing: no asks count. |
| ITB-14 | Issues table: Columns | Created and Updated time columns, Updated hidden by default, each empty when the time is missing. | | Missing: no times. |
| ITB-15 | Issues table: Columns | A row from an older server (no `created_at` or `created_by`) still draws. | | |
| ITB-16 | Issues table: Sort | The default order is the queue position, with issues not in the queue last. | changed | The fork orders by rank inside each status group. |
| ITB-17 | Issues table: Sort | A header click sorts that column ascending or descending, with `aria-sort`; the sort goes in `?sort=`, `-` for descending. | | Missing: no sort. |
| ITB-18 | Issues table: Sort | Each column has its own comparison: Key by number, Status in workflow order, rows without Priority, Queue or Created last in both directions, Created by the instant, Open asks largest first. | | Missing: no sort. |
| ITB-19 | Issues table: Sort | An empty `?sort=` means no sort, and unknown ids are dropped. | | Missing: no sort. |
| ITB-20 | Issues table: Groups | A "Group by" picker (Priority, Status, Epic, Assignee, Created by, Claimed by, Created, Updated) writes `?group=` and opens every group. | changed | The fork always groups by status, with no picker. |
| ITB-21 | Issues table: Groups | Headings follow the column's own order (P0–P3, workflow, numeric names, empty last), whatever the row sort. | | Partly: the fork's status groups are in lifecycle order, an unknown status last, and there is no other grouping. |
| ITB-22 | Issues table: Groups | A group header shows its count, "next in queue #N", a small status bar and a status breakdown. | | Partly: the fork's header shows the glyph, the name and the count. |
| ITB-23 | Issues table: Groups | When a page splits a group: "(continued)", "3 of 20 issues", and no heading left alone at a page's end. | | Missing: no paging. |
| ITB-24 | Issues table: Groups | Grouped by epic, an epic is its group's linked heading, and an epic with no listed child keeps its own row. | | Missing: no epic grouping. |
| ITB-25 | Issues table: Collapse | A group heading folds the group; a folded group keeps its heading and count and opens again, and the heading is named "Collapse/Expand `<heading>`, N issues". | | The fork's heading folds the group, but its button lacks the "Collapse/Expand …" name. |
| ITB-26 | Issues table: Search | A "Search issues" box over the key, title, epic, assignee, creator, claimer and labels, with `?q=` capped. | | Missing: no search. |
| ITB-27 | Issues table: Search | Every word must match, and a word of 5 or more letters may be one edit off. | | Missing: no search. |
| ITB-28 | Issues table: Filters | Per-column header filters pick values with counts, or take typed text for Key and Title, under `f.<id>`, `status` and `label`; labels must all match, ignoring case. | | Missing: the fork's filter menu is not used here. |
| ITB-29 | Issues table: Filters | The table opens on open statuses only; Done is "not loaded" until read, and an unknown `?status=` stays as a value. | changed | The fork reads every status, Done included, with no filter. |
| ITB-30 | Issues table: Filters | "Claimed by" offers "Nobody or lapsed" (`?unclaimed=1`), with a notice when the registry cannot be reached. | | Missing: no filters. |
| ITB-31 | Issues table: Filters | "Needs you" and "Unread" chips. | | Missing: no filters. |
| ITB-32 | Issues table: Filters | "Clear filters" goes back to the opening view and clears q, page, needs-you, unread and unclaimed, loading no closed issue. | | Missing: no filters. |
| ITB-33 | Issues table: Filters | `?only=` narrows to picked issues, with a removable chip "Showing: `<label>` · N of M issues". | | Missing: no filters. |
| ITB-34 | Issues table: Column choice and widths | A Columns menu shows or hides any column except the checkbox. | | Missing: no columns. |
| ITB-35 | Issues table: Column choice and widths | Dragging a column edge resizes it, never below its minimum, which is smaller on a phone. | | Missing: no columns. |
| ITB-36 | Issues table: Column choice and widths | Dragging a header onto another reorders the columns. | | Missing: no columns. |
| ITB-37 | Issues table: Column choice and widths | Pinned columns stay in view while scrolling sideways: Select, Priority, Key and Title within 60% of a wide box (Title narrows, and pins drop from the right), and Select, Key and Title within 85% on a phone. | | Missing: no columns. |
| ITB-38 | Issues table: Column choice and widths | Named layouts (`opens`, `widths`, `pins`, `fits`, `yields`, `rowActions:false`), with Title filling the box. | | Missing: no layouts. |
| ITB-39 | Issues table: Column choice and widths | On a phone, Title's header stacks and the status bar scrolls sideways. | | Partly: the fork hides the assignee below 768 px and has no headers. |
| ITB-40 | Issues table: Address | Every view control is in the address, defaults write nothing, and changes replace the history entry. | | Partly: the fork writes only `?item=`, for the peek, with a replace. |
| ITB-41 | Issues table: Address | Any change but the page returns to page 1, and a late Done listing keeps the page the address named. | | Missing: no paging. |
| ITB-42 | Issues table: Address | `stateKey` prefixes a table's controls so two tables can share a page. | | Missing: no prefixes. |
| ITB-43 | Issues table: Storage | Widths, order and visibility are kept per project under `dispatch.project-table.<key>`, keeping other fields; the first write stores Updated hidden. | | Missing: the fork keeps only folds. |
| ITB-44 | Issues table: Storage | Bad stored state is dropped (unknown or inherited names, pinned visibility, widths outside 36–2000, non-object JSON), and storage that is refused never breaks the table. | | Partly: the fork's folds persist with quiet writes, but it has no layout to check. |
| ITB-45 | Issues table: Selection | "Select all N matching" selects past the page. | | Missing: no selection. |
| ITB-46 | Issues table: Selection | A row no longer listed leaves the selection and comes back unselected. | | Missing: no selection. |
| ITB-47 | Issues table: Selection | The command bar is told the selection in table order, and it is cleared on unmount. | | Missing: no selection. |
| ITB-48 | Issues table: Selection | A floating selection bar with "N selected" and the bulk actions, at the foot from `sm` up. | | Missing: the fork's selection bar is used on Agents only. |
| ITB-49 | Issues table: Keys | `j`/`k` move DOM focus between issue rows, skipping headings, and scroll to a row not yet drawn. | changed | The fork's `j`/`k` and arrows move a highlight over the rows of open groups and scroll it into view. |
| ITB-50 | Issues table: Keys | `o` and Enter open the issue in hand, not its parent. | | |
| ITB-51 | Issues table: Keys | `x` selects or deselects the focused row. | | Missing: no selection. |
| ITB-52 | Issues table: Row actions | Hover or focus on a queued row behind #1 shows "Start next". | | Missing: no row actions. |
| ITB-53 | Issues table: Row actions | Rows the last action changed stay marked until the next action. | | Missing: no row actions. |
| ITB-54 | Issues table: Bulk actions | "Start next" writes ranks in queue order, stopping at the first refusal and naming what did not move; it says "already starts next", and asks "Start these next?" past the page. | | Missing: no bulk actions. |
| ITB-55 | Issues table: Bulk actions | Move to epic takes two steps (select, then Move), so an arrow key writes nothing, and Take out of epic is beside it; closed issues are skipped and counted, and an all-closed choice is refused. | | Missing: no bulk actions. |
| ITB-56 | Issues table: Bulk actions | "New epic from these" opens a name dialog; on a possible duplicate it offers "Create anyway" and "Cancel new epic", and a create that landed without an answer writes no parents. | | Missing: no bulk actions. |
| ITB-57 | Issues table: Bulk actions | Moving in-work issues under an epic not in work, or a done epic, first asks "Move X into work too?" or "Reopen X too?" with the dry run's changes; Cancel writes nothing. | | Missing: no bulk actions. |
| ITB-58 | Issues table: Bulk actions | At most 8 writes are in flight. | | Missing: no bulk actions. |
| ITB-59 | Issues table: Bulk actions | A partial failure says "N of M changes saved. Changes not saved: … Retry each failed change in Pending changes.", with its own wording for stopped and expired writes. | | Missing: no bulk actions. |
| ITB-60 | Issues table: Bulk actions | Each write is in the durable write store under its issue and can be retried alone. | | Missing: the fork's list makes no writes. |
| ITB-61 | Issues table: Bulk actions | An aria-live notice line: a status, or an alert on error. | | Missing: no notice line. |
| ITB-62 | Issues table: Epic actions | "Epic actions ▾" holds Rename (a dialog) and "Start all its queued issues next", children hidden by a filter included. | | Missing: no epic actions. |
| ITB-63 | Issues table: Epic actions | Merge into another epic: pick, "Merge…", then confirm "Merge this epic?". It moves the open members, posts a reason and closes the source, and is refused while an open child in any project is under it. | | Missing: no epic actions. |
| ITB-64 | Issues table: Recovery | An interrupted action is kept in storage as an "Interrupted table action" region with Finish and Dismiss; new actions are refused until then, and the record expires after a day. | | Missing: no recovery. |
| ITB-65 | Issues table: Recovery | Finish checks again, asks again, resends refused writes 8 at a time and never posts a merge reason twice; a question open at unmount writes nothing. | | Missing: no recovery. |
| ITB-66 | Issues table: Edits | The priority can be changed from its cell, and is locked when the issue is done. | | Missing: the fork's priority bars are read-only, in the row and in the peek. |
| ITB-67 | Issues table: States | A skeleton while loading. | | |
| ITB-68 | Issues table: States | A failed first load says "Could not load issues." with "Retry loading issues". | changed | The fork says "Could not load the issues." with Retry, and for 403/404 a reason with no Retry. |
| ITB-69 | Issues table: States | A failed refresh keeps the rows and shows an alert with Retry. | | Missing: the fork records a failed refresh but never draws it. |
| ITB-70 | Issues table: States | "Loading closed issues…", with its own "Retry loading closed issues". | changed | The fork reads every issue in one read. |
| ITB-71 | Issues table: States | "Could not load N ancestors; affected rows show Unknown epic." with "Retry loading ancestors". | | Missing: no ancestor read. |
| ITB-72 | Issues table: States | When empty, the caller's message, else "No issues match these filters." | | Partly: the fork says "No issues yet", with no filtered-empty case. |
| ITB-73 | Issues table: Live and data | Server events refresh the rows. | | |
| ITB-74 | Issues table: Live and data | Open issues are read first, and every issue only when Done is let through. | changed | The fork always reads every issue. |
| ITB-75 | Issues table: Live and data | The read waits behind a Board move that has not been answered. | | |
| ITB-76 | Issues table: Live and data | Missing parents are read at most 8 at a time, with one retry policy. | | Missing: no parent read. |
| ITB-77 | Issues table: Live and data | New data keeps the cells already drawn, their focus and the scroll box. | | Partly: the fork's list items are keyed, but no test holds it. |
| ITB-78 | Issues table: Scale | Paging (25/50/100/250/All), "Rows a–b of n", "Page x of y", Previous and Next, and "N of M issues in K groups". | | Missing: every row is on one page. |
| ITB-79 | Issues table: Scale | Virtualised rows (overscan 12), the box measured by a `ResizeObserver`, and a scroll that reads no layout. | | Missing: the fork draws every row. |
| ITB-80 | Issues table: Accessibility | The names the tests rely on: region "Project issues", table "Project issues table", row "`<key> <title>`", "Search issues", "Group by", "Columns" and "Issues by status". | | Partly: the fork's list is named "Issues", and a row's name joins the priority label, key and title. |
| ITB-81 | Issues table: Accessibility | A status bar counts queued, running and epic issues; a segment click shows only that status, and a legend shows when the names do not fit. | | Partly: the fork shows "N of M done" with a progress bar from 768 px, with no segments to click. |
| ITB-82 | Issues table: Accessibility | Popovers close on an outside press or Escape and return focus to their button, and Tab stays inside them. | | Missing: no popovers. |
| ITB-83 | Issues table: Accessibility | A preview on hovering the key, title or parent link. | changed | The fork has a peek in `?item=` with the status, priority, assignee and the spec's first 14 lines; it follows the highlight, Escape closes it, and it opens only from the palette. |
| ITB-84 | Issues table: Scoped tables | The table scoped to one priority's work across projects, with Project, Advances and Moved there columns and no epic actions. | | Missing: none on the project page. |

## In the fork only

On the Priorities list, a pointer-hover highlight, a peek with Open priority that Escape closes, and a prefetch of the priorities on the route. On the single Priority page, the document title "`<title>` · Dispatch", the same prefetch, and a wrapper of upstream's page that nothing imports yet. On the project page, an issue count and an "N of M done" bar in the header, a "+" New issue on the Triage group, status groups that fold and stay folded in browser storage across tabs, and a row highlight that the pointer and `j`/`k` move. The project page also has a side peek in `?item=`: its bar holds the status glyph, the key, copy buttons and Close, and its foot "Open issue" with the `o` key; it follows `j`/`k`, Escape closes it, and a peeked issue in a folded group unfolds it. It is a 480 px column beside the list from 1280 px, over the list below that, and full width below 768 px.
