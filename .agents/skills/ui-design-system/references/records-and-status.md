# Records, status, inline editing and forms

A record is an issue, a document, an agent, a priority, a machine or a broadcast.

## Record view and peek (IV)

**IV1** A record's page (`RecordView`) has two columns: the main column (title, body, children, activity) and a properties panel at the right, 280 px wide, with a 1 px `border-border` edge. Below 1024 px the panel moves into the header as a row of property chips. Linear: the issue view. Pages: issue, document, agent, priority, machine. Check: `packages/ui/src/blocks/record-view/record-view.test.tsx`; reviewer.

**IV2** The body text in the main column is at most 720 px wide (`max-w-180`) and centred in its column when the column is wider. A list, a board or a table uses the full width. Linear: the centred issue content. Pages: issue, document, broadcast. Check: reviewer.

**IV4** The record's header is one row: the breadcrumb (`Project › KEY`), then at the right the position in the list it came from (`3 / 84`), previous and next buttons, ordered as `k` and `j`, and the `⋯` menu. Facts go to the properties panel, not more header rows. Linear: the issue header. Pages: issue, document. Check: `packages/ui/src/blocks/record-header/record-header.test.tsx`; reviewer.

**IV5** The title is the page's `h1`, a `SurfaceTitle size="page"` (20 px, semibold). Pages: issue, document, priority. Check: `packages/ui/src/blocks/record-header/record-header.test.tsx`.

**IV6** Each property in the panel (`PropertiesPanel`) is one `h-row` row: its label at the left (`Heading size="label"`, muted) and its value at the right (icon and text). An empty value reads `Add <property>` in `muted-foreground` (VA2). Linear: the details pane's rows. Pages: issue, agent, machine. Check: `packages/ui/src/blocks/properties-panel/properties-panel.test.tsx`; reviewer.

**IV8** The Inbox is a split view: the list at the left, at least 300 px wide, and the selected item at the right (`?item=`). `j` or `↓` and `k` or `↑` move the open row itself (`data-current`, `bg-accent`), and the item follows; hover changes nothing. Linear: the split Inbox. Pages: Inbox. Check: `inbox-preview.e2e.ts`; `src/features/inbox/list.test.tsx`.

**IV12** Where the Inbox's pane does not show beside the list, the keys move the focus over the rows, and Enter or a click opens the focused row in the list's place, under a bar with the way back to the list and the previous and next rows. Check: `inbox-preview.e2e.ts`; `src/features/inbox/list.test.tsx`.

**IV13** In the list's place (IV12), `j` and `k` move to the next and previous row, and the arrows scroll the row. Pages: Inbox. Check: `inbox-preview.e2e.ts`; `src/features/inbox/list.test.tsx`.

**IV14** In the list's place, Escape, the way back or the browser's Back brings the list back with the focus on the row last read; Escape in a text box or on a control in the row first takes the focus out of it. Pages: Inbox. Check: `inbox-preview.e2e.ts`; `src/features/inbox/list.test.tsx`.

**IV15** From 1024 px, a click on an Inbox row, or Enter on a row other than an open ask, shows that row in the pane (IV8). Pages: Inbox. Check: `src/features/inbox/list.test.tsx` for a click; reviewer for Enter, which the row's button turns into a click.

## Status and priority (SP)

**SP1** A status shows as one 14 px glyph (`StateGlyph`; `size-3.5`, and `size-4` in the properties panel) whose shape follows the lifecycle (SP13). Linear: workflow status icons. Pages: every list, board, peek and record of an issue. Check: `packages/ui/src/components/state-glyph/state-glyph.test.tsx`; reviewer.

**SP13** A status's glyph (SP1): triage a filled disc with two arrows cut out; icebox and backlog a dashed ring, each with its own mark; todo an empty ring; in_progress, testing, needs_review and retro a ring with a pie a quarter, half, three quarters and nearly full; done a filled disc with a check. Check: `packages/ui/src/components/state-glyph/state-glyph.test.tsx`; reviewer.

**SP2** Status and priority glyphs are monochrome: `foreground` for the filled part and an in-progress ring. A priority's unfilled bars are `track`, a faint step 4.5:1 or more from the filled bars, so each level reads apart. Colour appears only as TK3 allows. Linear: coloured icons, not here. Check: the design-rule tests; reviewer.

**SP10** The dashes of no priority, and a state glyph's ring and dot before work starts (dashed or empty), are `muted-foreground`: they are the whole glyph, not a track (SP2). Check: the design-rule tests; reviewer.

**SP3** A priority shows as bars: P0 a filled square with an exclamation mark, P1 three filled bars, P2 two of three, P3 one of three, no priority three short dashes. An ask's urgency matches: blocking as P0, high, med and low as P1, P2 and P3. Linear: priority icons. Pages: lists, boards, the Inbox, records. Check: `packages/ui/src/components/bars-glyph/bars-glyph.test.tsx`; `src/parts/priority/priority-bars.test.tsx`; reviewer.

**SP4** Every status, priority and urgency glyph has a text name: its `aria-label`, its tooltip ("Status: In progress"), and its label in a picker. Check: `packages/tl-dispatch/e2e/accessibility.e2e.ts`; reviewer.

**SP5** A picker lists its values in their order (`ISSUE_STATUSES`; P0 to P3, then no priority), each with its label, the current value checked. Typing filters. Linear: the status and priority menus. Check: reviewer.

**SP7** A badge says what kind of fact it shows. A neutral fact (a role, a kind) is an `outline` badge, and a flag that lowers attention (archived, revoked) is a `muted` badge. A state is its glyph (SP1), or a `danger`, `warning` or `success` badge. Check: reviewer.

## Inline editing (IE)

**IE5** Every write of a record goes through `useWrite` in `src/data/write.ts`, which owns the write's optimistic value and its failure. The caller names each query the value stands in and how the value changes it, and writes no `onMutate`, no `onError` and no cache update of its own. Check: `src/data/write.test.tsx`; `tests/layering.test.ts`.

**IE10** A write first cancels the reads already out for its queries, then shows the new value. A read, a poll or a live event that comes while the write is out waits until it ends, so none shows the old value. Check: `src/data/write.test.tsx`.

**IE11** When a write ends, either way, its queries are read again, and after a failure so is one no view reads; one that held nothing before holds nothing again, unless a newer write changed it. So the server's value comes back, not a saved copy, and another write of the record is not undone. Check: `src/data/write.test.tsx`.

**IE6** A write's failure shows one toast saying what failed and why, with Retry only when a second try can work: none for a 403, 404 or conflict only the reader can settle. A write the reader stopped says it may have been made; its Retry makes the same press again. A form shows its own (FM12). Check: `src/data/write.test.tsx`.

**IE7** Undo shows only when the write and its inverse change that one record. Check: reviewer.

**IE8** Only a costly write that cannot be undone asks first, in an `AlertDialog` of the UI package, never in `confirm`. Check: the design-rule tests; reviewer.

**IE9** A read through `useRead` in `src/data/read.ts` follows the error-state rules ER3 to ER9 (`keyboard-and-feedback.md`). A read's 409 keeps its Retry, because the conflict rule is for writes. Check: `src/data/read.test.tsx`.

## Forms (FM)

Upstream's forms, such as the delivery settings form and the artifacts widget's title form, keep their own labels, placeholders, failure lines and submit states until rebuilt.

**FM1** Every field of a form has a label that names it: a `Label` that wraps its control or names it with `htmlFor`. A lone control outside a form, such as a row's selection checkbox or a list filter, may take `aria-label`. Pages: machine login, every rebuilt form. Check: `machine-login-page.test.tsx`; MLP-11, MLP-15 and MLP-16; `packages/tl-dispatch/e2e/accessibility.e2e.ts`; reviewer.

**FM10** A form field's placeholder only shows the value's shape, such as `XXXX-XXXX`; it is never the label. Pages: machine login, every rebuilt form. Check: reviewer.

**FM2** A server's field error shows under its field, and the field names it while it still holds the value sent: `aria-describedby` points at the error, and `aria-invalid` marks a value the server refused. Pages: machine login, every rebuilt form. Check: MLP-02 and MLP-20.

**FM11** A failure that says nothing of the value, such as a 401, a 403, a 429, a 5xx or a stopped send, leaves `aria-invalid` off (FM2). Pages: machine login, every rebuilt form. Check: MLP-20.

**FM12** A form shows its write's failure itself, in place of IE6's toast; its write sets upstream's `inline`, so the pending-writes indicator does not keep the refusal as well. Pages: machine login, every rebuilt form. Check: reviewer.

**FM13** A refusal the form cannot tie to one field, such as a sign-in approval's 400 `SCOPE_NOT_CONSENTABLE`, shows under the button that sent the refused write and marks no field. Pages: machine login, every rebuilt form. Check: MLP-21.

**FM3** During a submit the fields stay enabled. The pressed button shows that it is busy and keeps the focus. Another button that would write the same record waits until the write ends. Pages: machine login, every rebuilt form. Check: MLP-08, MLP-09 and MLP-10.

**FM4** A `packages/ui` field's text is 14 px, and 16 px on a coarse pointer (`pointer-coarse:text-base`), so a phone does not zoom in on it; the class is the component's own, since a registry consumer has no app stylesheet. Pages: every page with a field. Check: `packages/ui/src/ui/input.test.tsx`, `packages/ui/src/ui/textarea.test.tsx` and `packages/ui/src/ui/combobox.test.tsx`.

**FM14** Upstream's unlayered rule sets every `input`, `select` and `textarea` a reader types or picks in to 16 px below 1280 px, except each `select` and `textarea` in the new issue page's header (`[data-issue-page] [data-issue-header]`) outside a menu or dialog. Pages: every page with a field. Check: reviewer, on upstream's first `@media (width < 80rem)` rule in `packages/dispatch/web/src/styles.css`.

**FM15** The document editor's comment and reply boxes keep 12 px: their library's class rule outranks the 16 px floor of FM14. Pages: every page with a field. Check: reviewer, on the `.mark-popover-textarea` rule in `packages/proof-editor/src/lib.css`.

**FM7** A field shows no error before the first submit: an empty field needs no message until then. Pages: every rebuilt form. Check: reviewer.

**FM8** A choice that can be empty offers its own `No <property>` option, as a priority picker lists no priority (SP5). Pages: every picker and every form. Check: reviewer.
