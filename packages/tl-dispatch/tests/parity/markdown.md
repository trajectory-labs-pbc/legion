# Markdown parity: upstream's Markdown body against the fork's reading view

The behaviours of upstream's Markdown body that the fork's reading view keeps.
The list was read from upstream's `features/refs/MarkdownBody.tsx`, `markdown-engine.ts`, `useRenderedMarkdown.tsx`, `task-checkboxes.ts`, `mermaid-diagrams.ts`, `RefPreview.tsx`, `Unfurl.tsx` and `DispatchPicture.tsx`, the `.dispatch-markdown` rules of upstream's `styles.css`, the block schema of `packages/proof-editor` (`editor/schema/block-ids.ts`), and their tests.
The engine stays upstream's: the parse (a remark and GFM worker, or the server's stored tree), the ProseMirror schema, the painting in slices, the references, the cards, the pictures, the typed blocks, the ask blocks and the diagrams.
The fork rebuilds the reading view around it: the type scale, the spacing, the lists, quotes, tables and code blocks, a copy button and highlighting on code, and the document's outline with heading addresses.

A row marked `inside` holds by upstream's engine alone, which the fork mounts as it stands, and its note names the upstream test that proves it.
Every other row of a rebuilt region gets a fork test whose name starts with its ID.

`scripts/check-parity.ts` holds this list to the tests.

| Region | Rebuilt |
| --- | --- |
| Body | no |
| Type scale | yes |
| Headings | yes |
| Lists | yes |
| Quotes and rules | yes |
| Tables | yes |
| Code | yes |
| Links and references | no |
| Reference cards | no |
| Pictures | no |
| Typed and ask blocks | no |
| Diagrams | no |
| Footnotes | yes |
| Surfaces | yes |

| ID | Region | Item | Mark | Note |
| --- | --- | --- | --- | --- |
| MDV-1 | Body | A stored text is drawn from the tree the server sent, and its Markdown is not parsed again. | inside | MarkdownBody draws a stored text's tree and parses no markdown for it |
| MDV-2 | Body | A long text with no tree shows its own characters, marked pending, until the parse worker answers, then its formatted body. | inside | paints its text at once, marked pending, then its formatted body |
| MDV-3 | Body | A text the parser refuses stays its literal characters, marked as the fallback. | inside | ends as its literal text, marked as the fallback, where the parser refuses it |
| MDV-4 | Body | With no worker, the text is formatted on the page's own thread. | inside | ends formatted on the page's own thread when no worker can be created |
| MDV-5 | Body | A body whose text grows formats what has closed since, and a streaming turn shows the rest as it stands. | inside | a body re-renders when its text grows, formatting what has closed since |
| MDV-6 | Body | A paint that is replaced part-way leaves the whole body the reader was reading, never part of one. | inside | holds none or all of the body it was reading while a part-built paint is replaced |
| MDV-7 | Body | Raw HTML the schema does not support shows as its literal text, with no element made. | inside | raw unsupported HTML renders as literal text with no element created |
| MDV-8 | Body | A chat turn keeps a single newline as a line break and still formats its blocks; a document reads hard-wrapped lines as one paragraph. | inside | a transcript turn keeps single newlines as line breaks and still formats blocks |
| MDV-9 | Body | The `inline` form draws the first block's inline marks on one line, with the later blocks' plain text after it. | inside | the inline variant drops a later paragraph's code span instead of leaking it as a bare linkifiable ref |
| MDV-10 | Type scale | The compact body (a card, a chat turn) takes the size and the colour of the text around it. | changed | The fork draws a compact body at the size around it in the text colour, and a trace step's in the step's colour |
| MDV-11 | Type scale | The reading body (a document, an ask's question, a broadcast) is 16 px running text on a relaxed line. | | The UI package's prose stylesheet applies the reading recipe (`textVariants` size `reading`); upstream draws every body in the surrounding size |
| MDV-12 | Type scale | The body's first block meets the box's top edge and its last block meets the bottom edge. | | |
| MDV-13 | Type scale | Paragraphs, lists, quotes, tables and code blocks are one even step apart. | | 12 px in the prose stylesheet; upstream's are Tailwind Typography's `prose-sm` margins, a different one for each block |
| MDV-14 | Headings | A heading inside a compact body reads as bold text at the body's own size, never a page heading. | changed | Upstream draws a compact body's headings at its own size, so an h2 and an h3 read as bold lines; the fork sets each level semibold and larger than the one under it, a step under a reading body's (18, 16 and 14 px against the reading body's 20, 18 and 16), so none reaches a page heading |
| MDV-15 | Headings | Each heading carries an id made from its words, and a `data-block-id`. | | Milkdown's heading `id` and proof-editor's block id |
| MDV-16 | Lists | Bullet and numbered lists keep their marker, nesting and start number. | | The fork mutes the markers, sets the numbers in even figures, and sets a list 24 px in with its items 4 px apart |
| MDV-17 | Lists | A tight list item reads as one line: its paragraph is unwrapped. | inside | draws its task checkboxes and unwraps its tight items when it is painted in slices |
| MDV-18 | Lists | A task item draws one disabled checkbox, ticked as its source is, in every list shape. | inside | a task item draws one disabled checkbox, ticked as its source is, in every list shape |
| MDV-19 | Quotes and rules | A block quote is set in from the text and muted. | | Upstream draws Typography's quote, italic, with a 4 px line at its left and quote marks; the fork's is upright with no line and no marks (SU2) |
| MDV-20 | Quotes and rules | A thematic break draws a rule across the column. | | |
| MDV-21 | Tables | A GFM table draws its header row, its body rows and each column's alignment. | changed | Upstream's stylesheet reads a column's alignment only in its editor, so its body draws every column at the start; the fork's body keeps the alignment |
| MDV-22 | Tables | A wide table scrolls inside its own box, never the page. | | |
| MDV-23 | Code | A fenced code block keeps its text exactly, in monospace, on its own block, and its long lines scroll. | | Upstream's `pre` from the schema, with `data-language` |
| MDV-24 | Code | Inline code shows its literal characters, tag-shaped text included, with no backslashes. | inside | a code span containing tag-shaped text renders the literal characters with no backslashes |
| MDV-25 | Code | A `dispatch://` reference inside code stays literal text, not a link. | inside | a dispatch reference inside a code span stays literal text, not a link |
| MDV-26 | Links and references | An external address is an ordinary link. | inside | an external URL unrelated to the app renders as an ordinary link |
| MDV-27 | Links and references | A bare email is a `mailto:` link. | inside | a bare email in text renders as a link to its mailto: address |
| MDV-28 | Links and references | A bare `dispatch://` ask reference links to the ask with its resolved question. | inside | a bare dispatch ask reference renders an inline link to the ask route with the resolved question |
| MDV-29 | Links and references | A block reference reads as the headline of its text and opens that block or version. | inside | a block reference reads as the headline of its text: the pinned version's, opening that version, or the current one, opening the block |
| MDV-30 | Links and references | A hand-written Markdown link to a `dispatch://` target resolves through `data-dispatch-href`. | inside | a hand-authored Markdown link to a dispatch:// target resolves through data-dispatch-href |
| MDV-31 | Links and references | Two references in one body each resolve their own link and title. | inside | two references in one body each resolve their own inline link and title, reading only what each shows |
| MDV-32 | Links and references | A bare issue key, and a `#id` of the record's own document, link where they name something; a text of no record links no `#id`. | | `useTextReferences`, read from the body's `source` |
| MDV-33 | Reference cards | A hover over a reference opens its card after a delay, and the card closes when the pointer leaves. | inside | the card opens only after the hover delay, loads populated, and closes when the pointer leaves |
| MDV-34 | Reference cards | Keyboard focus on a reference opens its card at once, and blur closes it. | inside | keyboard focus opens the card at once, scrolling under it repositions rather than closes, and blur closes it |
| MDV-35 | Reference cards | Escape closes the open card. | inside | Escape closes the open card |
| MDV-36 | Reference cards | A body that is nothing but references draws a card for each, in order, under itself. | inside | Unfurl cards every reference of a body that holds several, in order |
| MDV-37 | Reference cards | A reference inside code shows no card. | inside | a reference inside code shows no card |
| MDV-38 | Pictures | A Dispatch picture at a version shows inline from that version's bytes, linked to its page. | inside | a Dispatch picture at a version shows inline from its version's bytes, linked to its page |
| MDV-39 | Pictures | A plain click on a picture opens it at full size. | inside | a plain click on a picture opens it at full size instead of following its link |
| MDV-40 | Pictures | A picture on another website is drawn as Proof draws it. | inside | a picture on another website renders as it always has |
| MDV-41 | Typed and ask blocks | A typed callout draws its name, kind and title above its content, as a document does. | inside | a typed callout in a body draws its name, kind and title above its content, as a document does |
| MDV-42 | Typed and ask blocks | An ask block draws the decision card: its urgency and Decision above, its options as rows below. | inside | an ask block in a body draws the decision card: urgency and Decision above, its options as rows below |
| MDV-43 | Typed and ask blocks | An ask block ignores the server-owned attributes its text forges, and draws an open decision. | inside | an ask block in a body ignores server-owned attributes its text forges and draws an open decision |
| MDV-44 | Typed and ask blocks | A container directive the schema refuses shows its fence lines, and the body still formats. | inside | a container directive the schema refuses shows its fence lines and the body still formats |
| MDV-45 | Diagrams | A mermaid block draws its diagram, its source closed behind "Mermaid source". | inside | a mermaid block draws its diagram in the preview's shadow root, its source closed behind Mermaid source |
| MDV-46 | Diagrams | A source the renderer refuses shows the reason and its source open, and no diagram. | inside | a source the renderer refuses shows the reason and its source open, and no diagram |
| MDV-47 | Footnotes | A footnote's reference is its label raised, and its definition is a block headed by its label, where the text holds it. | | Upstream's schema carries GFM footnotes, and no upstream test draws one |
| MDV-48 | Surfaces | An agent's turns, assistant and reasoning text alike, are drawn as Markdown. | inside | the agent transcript renders assistant and reasoning text as Markdown |
| MDV-49 | Surfaces | A streaming assistant turn formats what has closed and shows the rest as it stands. | inside | a streaming assistant turn formats what has closed and shows the rest as it stands |
| MDV-50 | Surfaces | A reference's hover card draws a comment's body and an ask's question formatted. | inside | the reference hover card renders a comment's body and an ask's question formatted |
| MDV-51 | Surfaces | A document is read with its text whole: a footnote or a link definition in one part serves the whole text. | | The read view cuts the tree the server read the whole text into, not the text; with no tree it draws the text as one body |
| MDV-52 | Surfaces | A document's text is drawn from the stored tree, with the document as its source, so a `#id` of its own questions links. | | |

## In the fork only

Not in upstream: a copy button on each code block, with a toast; syntax highlighting, loaded with its own chunk and never in the entry; a language label on a code block that names one; a document page that scrolls to the heading its address names; and, on a document with three or more headings, an outline of its second- and third-level headings at the right where the record keeps the text at least 640 px beside it (up to its 720 px measure), which an open margin can take, with the section in view marked, and elsewhere a Contents menu in the header, a pick naming its heading in the address; and upstream's editors of a project document (`?mode=edit`), of an issue's spec and other documents, of an agent's document, of the Inbox drawer's documents, and of a priority's description (compact in the list's peek), whose bodies take the prose stylesheet on their root, so each kind of block has the read view's type and spacing.
