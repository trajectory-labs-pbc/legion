# Search

The search palette, `$mod+k`, which the fork rebuilt in its own parts.
Upstream's `SearchPalette` and its tests are the source of this list: each item is a capability of upstream's palette.
The logic stays upstream's (the tiered search, the filters, the offers, the scope); the fork draws the view.
`scripts/check-parity.ts` holds it to the tests.

| Region | Rebuilt |
| --- | --- |
| Results | yes |
| Messages | yes |
| Keys | yes |
| Commands | yes |
| Filters | yes |
| Scope | yes |
| Offers | yes |

| ID | Region | Item | Mark | Note |
| --- | --- | --- | --- | --- |
| SRC-1 | Results | Hits are grouped under their issue or document, the matched words are marked, and a done issue's hits are dimmed | changed | A hit is one 36 px row with its kind's 16 px glyph and its snippet cut on its line, and an issue whose own text matched is that hit's row, with no heading over it; upstream wraps the snippet to two lines under a heading, with a kind chip |
| SRC-2 | Results | When the list holds fewer hits than the query matched, it says "Showing the best N of M matches" | | |
| SRC-3 | Results | An edited post's hit carries the edited mark | | |
| SRC-4 | Results | A deleted post's hit draws the deleted line in place of its snippet, with no edited mark | | |
| SRC-5 | Results | A document's hits are grouped under the document, and a click opens their discussion | | |
| SRC-6 | Results | An ask hit says where the ask stands, who closed it, the options chosen, and its latest answer | | |
| SRC-7 | Results | An ask hit shows only the start of a long answer, cut at a word | changed | The answer is on the hit's second line, cut at its end; upstream draws it as a block under the hit |
| SRC-8 | Results | A hit's row is its record's preview trigger | | |
| SRC-10 | Messages | Below two characters nothing is searched, and the palette says so | | |
| SRC-11 | Messages | A query over the limit names the limit and is not searched; a query at the limit is | | |
| SRC-12 | Messages | "Searching…" while the search is out | | |
| SRC-13 | Messages | A failed search says so, and its Retry searches again | | |
| SRC-14 | Messages | A search that finds nothing says so in the person's words | | |
| SRC-15 | Messages | The operator forms are listed, and the ones the query uses are marked "in use" | changed | The forms are the field's help, shown from the help button at the end of the filter row; upstream lists them under the field |
| SRC-16 | Messages | When meaning search is not running, it says so and still shows the keyword hits | | |
| SRC-17 | Messages | A project list that failed to load says so under a query, with a Retry | | |
| SRC-18 | Messages | The keys that drive the palette are named at its foot | | |
| SRC-20 | Keys | The arrows move the highlight, the box names it as its active option, and Enter opens the highlighted row | | |
| SRC-21 | Keys | A refetch that re-ranks the hits keeps the highlight on its hit | | |
| SRC-22 | Keys | A re-rank that drops the highlighted hit leaves no row highlighted, and Enter opens nothing | | |
| SRC-23 | Keys | Escape closes the palette, wherever the focus is | | |
| SRC-24 | Keys | `$mod+k` closes the palette | | |
| SRC-25 | Keys | A move to another address, back, or a link to the same address closes the palette; the page replacing its own address does not | | |
| SRC-26 | Keys | A chosen command runs after the palette has closed and the focus is back on what opened it | | |
| SRC-27 | Keys | The box and its keys work before the rows' code arrives: a key typed right after `$mod+k` reaches the box, and Enter runs the row in front | | |
| SRC-28 | Keys | While the search is out, the arrows walk only the rows above More actions | | |
| SRC-30 | Commands | An empty box lists the recent items, then the actions, each with its keys | | |
| SRC-31 | Commands | A query found inside an action's label lists the action under More actions below the hits, and Enter opens the first hit | | |
| SRC-32 | Commands | A query that starts an action's label lists the action above the hits, and Enter runs it | | |
| SRC-33 | Commands | A query that names a project lists the project, and Enter opens it | | |
| SRC-40 | Filters | A filter chip narrows the search, reads back as field, operator and value, and comes off again | | |
| SRC-41 | Filters | The page's project is the search's context, not a chip | | |
| SRC-42 | Filters | An author is taken on Enter, not while it is typed | | |
| SRC-43 | Filters | The Project menu lists the projects, and the one picked narrows the search | changed | Project is one of the Filter button's fields, and its projects show in the filter row; upstream draws a Project menu beside the field |
| SRC-44 | Filters | An updated-since day narrows the search to posts updated from the start of that day | changed | Updated since is one of the Filter button's fields, and its day box shows in the filter row; upstream draws the box beside the field |
| SRC-50 | Scope | The scope line names the issue the page is on, and is absent where the page names nothing | | |
| SRC-51 | Scope | Backspace on an empty box widens the scope to the project; on words it removes a letter | | |
| SRC-52 | Scope | Tab narrows the scope to the block the writing cursor was in | | |
| SRC-60 | Offers | Words that matched nothing are offered as a new issue, at the foot and not highlighted | | |
| SRC-61 | Offers | Words on a page whose issue an agent holds are offered to that agent; pressing sends them once and says so | | |
| SRC-62 | Offers | Accepting the new-issue offer writes the words as the issue's first criterion, labels it, routes it and opens it | inside | accepting writes the words as the issue's first criterion, labels it, routes it and opens it |
| SRC-63 | Offers | The send-to-agent offer is absent with no claim, a person's claim, a holder that stopped, or no registry | inside | the row is absent with no claim, a person's claim, a holder that stopped, or no registry |
| SRC-64 | Offers | A send or a create the person stopped says it may have been made | inside | a send the person stopped says it may have been sent, not that it could not be |
