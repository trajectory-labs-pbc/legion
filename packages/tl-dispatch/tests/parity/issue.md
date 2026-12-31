# Issue page

The issue page, `/issues/:key` and the addresses under it, which the fork draws while the "New issue page" flag is on.
This list holds only the items that the page's browser tests name by ID, so it is not yet a full list of upstream's page.
No region is marked rebuilt: each still draws upstream parts (the document editor, the conversation, the activity, the file list, the comments and the rarer properties), and upstream's page still shows with the flag off.
`scripts/check-parity.ts` holds it to the tests.

| Region | Rebuilt |
| --- | --- |
| Overview | no |
| Progress | no |
| Discussion | no |
| Files | no |
| Properties | no |
| Comments | no |
| Addresses | no |

| ID | Region | Item | Mark | Note |
| --- | --- | --- | --- | --- |
| ISS-1 | Overview | The open sub-issues come first, those nearest their end at the top, and the done ones fold under their count | changed | Upstream lists them in the order they were filed |
| ISS-2 | Overview | A question that waits on the reader is answered at the top of the page, and leaves once answered | changed | Upstream asks it in the comments column |
| ISS-3 | Properties | The priority, the due date and the labels are changed in their rows | changed | Upstream spreads them over its header and its Details |
| ISS-4 | Properties | `e` or a press edits the title in place: Enter or leaving it saves, Escape puts it back | |  |
| ISS-5 | Comments | A press on a highlighted passage opens its comments beside the page | changed | The comments share the panel with the properties |
| ISS-6 | Addresses | Each address of upstream's tabs opens the view and the part that hold what the tab showed | changed | Four views in place of eleven tabs |
| ISS-7 | Addresses | `t` and a letter open the part that upstream's tab of that letter held | |  |
| ISS-8 | Overview | On a phone the whole record scrolls as one, and nothing scrolls sideways | |  |
| ISS-9 | Addresses | With the flag off the page is upstream's | |  |
| ISS-10 | Comments | A comment works on the spec, the plan and the verification, whichever was open before, and a cancelled one leaves no mark | changed | Upstream's Plan and Verification tabs open no comment box |
| ISS-11 | Properties | A refused title says so with Retry, and Escape puts the saved one back | |  |
| ISS-12 | Properties | A refused parent, message route or release says why | changed | Beside the field, or in a toast for the release; upstream says it under its header |
| ISS-13 | Properties | A refused pick says so, whichever field was refused before it | |  |
| ISS-14 | Properties | A field's key and `t o` put the properties back in the panel | changed | The comments share the panel with the properties |
| ISS-15 | Properties | An inherited priority is made the issue's own at the same level | |  |
| ISS-16 | Overview | A slow issue shows its frame, then boxes | changed | Upstream shows its own skeleton |
| ISS-17 | Overview | The decisions' address shows the decisions, with none made yet | changed | Without that address, a part with nothing in it is not drawn |
| ISS-18 | Addresses | An address followed again lands again | changed | A tab of upstream's holds one part, so it has nowhere to land |
| ISS-19 | Overview | Back in a view, the reader is where they left it | |  |
| ISS-20 | Progress | The checks' address opens the verification document where it marks no checks | |  |
| ISS-21 | Addresses | The threads' address of upstream's outline page opens the conversation | changed | Discussion holds the threads |
| ISS-22 | Overview | A pull request in a sub-issue's row opens the pull request, and the rest of the row the sub-issue | |  |
| ISS-23 | Properties | Done closes the issue, and a status picked on a closed one reopens it | changed | Upstream closes with a button and leaves Done out of the list |
| ISS-24 | Overview | Decisions that do not load say so | |  |
| ISS-25 | Properties | Done picked while the title is still being saved closes the issue after it | changed | Upstream turns Close off until the title is saved |
| ISS-26 | Properties | Reopen pressed twice sends one write | |  |
| ISS-27 | Progress | A check that failed after it passed at the same commit shows as failed | |  |
| ISS-28 | Properties | An issue that holds the most labels takes no other, and says why | |  |
| ISS-29 | Properties | Closing an issue with open sub-issues asks what to do with them, with the comments open | |  |
| ISS-30 | Properties | On a narrow window the button that opens the comments says so | changed | Upstream's button opens Details, which holds the properties too |
| ISS-31 | Addresses | The address of a comment keeps what is open while it finds its place | |  |
| ISS-32 | Overview | A sub-issue's age counts to now on a page left open | |  |
| ISS-33 | Properties | An emptied title is refused in its field, which stays to be filled | |  |
| ISS-34 | Addresses | The address of a comment on a document opens it beside its words | |  |
| ISS-35 | Comments | In the column the comments keep the line under the questions, and lose the drawer's resize handle | changed | The page sets the column's width |
| ISS-36 | Overview | The first sub-issue done on a page left open stays folded while others are open | |  |
| ISS-37 | Overview | A document's version menu lists the versions that the issue's read leaves out, a page at a time, and offers a retry when their read fails | |  |
