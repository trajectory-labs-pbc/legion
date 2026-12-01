# Margin parity: upstream's document margin against the fork's

The list was read from every source and test file in upstream's `features/margin/`, plus the margin's callers in `../doc/ProofDocument.tsx` (selection bar, mark click and hover, block reference chips) and the props of `../inbox/AskCard.tsx`, which draws every ask card the margin lists.
The logic a rebuild would keep is upstream's hooks and pure modules: `useMarginItems` (reads, threads, ordering, the action queue), `useMarginSheet` (selection, landing, compose and phone-thread state), `useMarginListeners` and `useCardHold` (holding a linked card in view), `card-stack.ts` (aligning cards to their anchors), `useAnsweredAsks`, `margin-width.ts`, and the pure strings and keys of `margin-context.tsx`.
A row is marked `inside` only where that logic alone decides the behaviour and an upstream test proves it; every component-drawn behaviour (cards, sheet, drawer, composer, ask card) is left unmarked.
The composer itself (`../conversation/MentionComposer`) and the ask card (`../inbox/AskCard`) are shared upstream components; their rows here cover what the margin's own tests assert of them, and the ask card's parts a margin ask shows (MRG-215 to MRG-221).

`scripts/check-parity.ts` holds this list to the tests. Each row of a rebuilt region gets a test whose name starts with its ID.

| Region | Rebuilt |
| --- | --- |
| Column | yes |
| Compact sheet | no |
| Details drawer | no |
| Alignment | yes |
| Anchors | no |
| Landing | no |
| Lists | yes |
| Threads | yes |
| Thread actions | no |
| Composer | no |
| Drafts kept | no |
| Changed meanwhile | no |
| Asks | no |
| Decisions | no |
| Pinned tab | no |
| Errors and live updates | no |

| ID | Region | Item | Mark | Note |
| --- | --- | --- | --- | --- |
| MRG-1 | Column | On a desktop issue or document page the margin is a column at the right of the page, 384 px wide by default, labelled "Review margin". | | |
| MRG-2 | Column | On a page with no document surface (Inbox, a project, Settings, Agents) the desktop margin draws nothing and takes no width, and keeps the reader's collapse choice for the next issue. | | |
| MRG-3 | Column | The "Resize margin" handle at the column's left edge widens the margin when dragged left and narrows it when dragged right. | | |
| MRG-4 | Column | With the handle focused, ArrowLeft widens the margin by 24 px and ArrowRight narrows it by 24 px. | | |
| MRG-5 | Column | A double-click on the handle puts the width back to 384 px. | | |
| MRG-6 | Column | The width never goes below 280 px or above 60 % of the window. | | |
| MRG-7 | Column | The handle is a vertical separator that reports its current, minimum and maximum width and controls the margin. | | |
| MRG-8 | Column | The width the reader sets is handed to the shell, which keeps it across loads. | | |
| MRG-9 | Column | "Hide margin" (›) collapses the desktop margin to a narrow rail labelled "Collapsed margin" with a "Show margin" (‹) button. | changed | Hide margin is a 28 px icon button in the column's head, and the rail's Show margin is one too; upstream's are 44 px glyph buttons, › and ‹ |
| MRG-10 | Column | Collapsed to its rail, the margin stays mounted and hidden, so an open composer and its unsent text survive. | | |
| MRG-11 | Column | Each compose the margin shows opens a collapsed rail again. | | |
| MRG-12 | Compact sheet | Below the desktop width the margin is a bar at the foot of the screen labelled "Review panel", with a drag handle and a button reading "Review (N)" where N is the open asks. | | |
| MRG-13 | Compact sheet | The bar's button is named "Open review panel (N open asks)" or "Close review panel (N open asks)", with "ask" for one. | | |
| MRG-14 | Compact sheet | Pressing the bar opens or closes the sheet; a vertical drag of 12 px or more opens it (upward) or closes it (downward) instead. | | |
| MRG-15 | Compact sheet | Open, the compact sheet is a modal dialog up to 85 % of the screen high over a dimmed backdrop; a press on the backdrop or Escape closes it. | | |
| MRG-16 | Compact sheet | Closed, the compact bar holds a band at the foot of the screen that floating controls keep clear of. | | |
| MRG-17 | Compact sheet | On a compact screen anything new for the margin (a composer, a document item link, a block filter, a focused mark) opens the sheet; on a desktop nothing opens. | | |
| MRG-18 | Compact sheet | On a phone, a mark click or a card tap opens the thread full-screen as a "Thread" dialog with a "Back" button. | | |
| MRG-19 | Compact sheet | The phone thread's Back is disabled while its reply is sending; Back and Escape close the thread and leave the review sheet open. | | |
| MRG-20 | Compact sheet | Closing the compact sheet also closes an open phone thread. | | |
| MRG-21 | Column | The margin's code loads after the page's first paint, and nothing is drawn in its place until it arrives. | | |
| MRG-22 | Details drawer | On the new issue page the margin is the "Details" drawer over the right of the page, closed on every load, headed by the page's own name for it and a Close button. | | |
| MRG-23 | Details drawer | The drawer keeps the reader's width and has its own resize handle at its leading edge, with the same arrow keys and double-click reset. | | |
| MRG-24 | Details drawer | The drawer draws only what the page put in the margin's slot, and nothing while the page has put nothing there. | | |
| MRG-25 | Details drawer | Opening the drawer puts the focus on its Close; closing it gives the focus back to where it was taken from. | | |
| MRG-26 | Details drawer | Escape closes the drawer, except when the focus is in a field, a dialog is open, or a menu is open inside the drawer. | | |
| MRG-27 | Details drawer | With the list of keys open over Details, Escape closes the list alone. | | |
| MRG-28 | Details drawer | On a phone the drawer is a full-width modal sheet, and "Shift+M" closes it while the focus is inside it. | | |
| MRG-29 | Details drawer | At 760 px and below a shade covers the page under the drawer, and a press on the shade closes it. | | |
| MRG-30 | Details drawer | On a phone a link followed inside the sheet closes it, including a link in a panel the page portals into it. | | |
| MRG-31 | Details drawer | On a phone a link that carries `data-keeps-details` (or sits inside an element that does), a download link, or a link with a target leaves the sheet open. | | |
| MRG-32 | Details drawer | A closed drawer opens for a new compose, for a card the reader picks, and once per navigation for a link to a card beside its document; a reader's Close after that keeps it closed. | | |
| MRG-33 | Details drawer | A link to an item that is a node of the issue's outline marks that item's card in the margin, expands nothing, holds no scroll, and leaves Details as it was. | | |
| MRG-34 | Alignment | An anchored comment card stands at the height of its highlighted text in the document. | | |
| MRG-35 | Alignment | A card that would overlap the card above it is placed 8 px below that card. | | |
| MRG-36 | Alignment | A card whose highlight has not been placed yet stacks below the card before it. | | |
| MRG-37 | Alignment | A card's place ignores the margin's own scroll, so scrolling a linked card into view never pushes it further down. | inside | an anchored card's placement ignores the margin's own scroll |
| MRG-38 | Alignment | The anchored region grows and shrinks as soon as a card inside it changes height, with no new render. | inside | the anchored region follows its card's height when the card resizes, with no render |
| MRG-39 | Alignment | A thread whose highlight is gone but whose block remains stands beside that block. | | |
| MRG-40 | Alignment | A legacy thread whose highlight is gone and that names no block flows in the "Discussion" section below the anchored cards. | | |
| MRG-41 | Alignment | An anchored card stays the same card (keeping an open editor's text) when its highlight's placement arrives after the first render. | | |
| MRG-42 | Anchors | Clicking a highlight in the document switches the margin to Comments, selects the card, expands its thread, and leaves the reader on the document. | inside | clicking a document mark opens its thread in the margin and stays on the document |
| MRG-43 | Anchors | A focus request for a highlight opens the matching thread in the compact sheet and marks the card current. | inside | focusItemForMark opens the matching thread in the compact sheet |
| MRG-44 | Anchors | Hovering a highlight in the document marks its card as hovered in the margin. | | |
| MRG-45 | Anchors | Hovering or selecting a card lights its highlight in the document; an orphaned card or a decision lights its block instead. | | |
| MRG-46 | Anchors | Selecting a card scrolls the document to its highlight; expanding a thread also focuses its block. | | |
| MRG-47 | Anchors | Pressing an orphaned card focuses the block it was on. | | |
| MRG-48 | Anchors | A click anywhere on a card except its links, buttons and fields selects it; Enter or Space on the focused card selects it too. | | |
| MRG-49 | Anchors | The selected card carries `aria-current="true"` and the selected style; a hovered card carries the same style. | | |
| MRG-50 | Anchors | A focused highlight's card is held in view in the margin as a linked card is. | | |
| MRG-51 | Anchors | A block's reference chip in the document ("N references on block") filters the margin to that block, switches to Comments, and opens the compact sheet. | | |
| MRG-52 | Anchors | A filtered margin says "References for this block" with a "Clear filter" button, and lists only that block's asks, threads and decisions. | | |
| MRG-53 | Landing | An issue's comment or ask link, or a document's item link, selects its card from the first frame. | | |
| MRG-54 | Landing | A desktop comment link switches the margin from Pinned to Comments and scrolls the card into view. | inside | a desktop comment deep link activates Comments and scrolls its card from Pinned |
| MRG-55 | Landing | On a phone a comment link marks its card but neither expands it, opens the Thread dialog, nor opens the review sheet. | inside | a phone comment deep link highlights its card without expanding it or opening the Thread dialog |
| MRG-56 | Landing | A project document's item link opens the compact sheet on its card. | | |
| MRG-57 | Landing | A link's quoted text is scrolled into view in the document once the document has placed that highlight. | | |
| MRG-58 | Landing | A reader who lands on a comment link can still select another card. | inside | a reader who lands on a comment link can still select another card |
| MRG-59 | Landing | A reader who lands on a comment link can select an ask under "Needs you". | inside | a reader who lands on a comment link can select a Needs you ask |
| MRG-60 | Landing | Following the same link again brings the reader back to its card. | inside | following the same comment link again brings the reader back to its card |
| MRG-61 | Landing | Following a second link selects the item that link names. | inside | following a second comment link selects the item that link names |
| MRG-62 | Landing | The linked card is held in view while the margin is still filling in. | inside | the margin holds a linked card in view while the margin is still filling in |
| MRG-63 | Landing | The hold ends once the reader scrolls the margin, wheels, touches or presses a key in it, or presses inside it. | inside | the margin stops correcting a linked card once the reader scrolls the margin |
| MRG-64 | Landing | A press in the document ends the hold only once that document has reported its layout, even an empty one. | inside | a press in the document takes over once the document has reported an empty layout |
| MRG-65 | Landing | A press in the document leaves the hold on while the layout reported is another document's. | inside | a press in the document leaves the hold armed while the layout reported is another document's |
| MRG-66 | Landing | A text change in the margin and the scroll it causes do not end the hold. | inside | a text update in the margin keeps its anchoring scroll from taking over |
| MRG-67 | Landing | A margin scroll that nothing in the margin caused ends the hold. | inside | a scroll the margin did not perform, with nothing having changed, ends the hold |
| MRG-68 | Landing | A relayout that scrolls the margin twice does not end the hold. | inside | a relayout that scrolls the margin twice leaves the hold alone |
| MRG-69 | Landing | A stream of scrolls after one relayout does not keep the hold's grace window open. | inside | a stream of scrolls after one relayout does not slide the window along |
| MRG-70 | Landing | A relayout's own scroll that arrives after a long task does not end the hold. | inside | a relayout's own scroll that lands after a long task leaves the hold alone |
| MRG-71 | Landing | Opening a composer ends the hold and scrolls the composer into view in the margin. | | |
| MRG-72 | Column | An issue's margin offers the tabs "Comments" and "Pinned", Comments first and selected. | | |
| MRG-73 | Column | A project document's margin offers only the "Comments" tab and the comment composer. | | |
| MRG-74 | Column | Every new issue or document opens the margin on Comments. | | |
| MRG-75 | Lists | The Comments tab lists, in order: the "Needs you" heading and open asks, a rule, the decided asks, "Anchored comments", "Discussion", the resolved toggle, and "Decisions". | changed | The Resolved toggle is a button in the column's head, "Resolved N", not a line in the list |
| MRG-76 | Lists | An issue's margin lists only threads whose root is anchored to the document on screen; unanchored comments and their replies stay in the Conversation. | inside | unanchored comments and their replies leave the margin; replies to anchored roots stay |
| MRG-77 | Lists | While the issue's document is still loading, no comment is listed. | inside | does not present unanchored comments while the issue artifact is loading |
| MRG-78 | Lists | An unanchored root comment is left out of an issue document's margin. | inside | Margin leaves an unanchored root out of document review |
| MRG-79 | Lists | A project document's margin also lists its threads that have no highlight. | | |
| MRG-80 | Lists | Anchored items are ordered by their place in the document; unplaced ones follow, newest first. | inside | useMarginItems orders found and missing document anchors |
| MRG-81 | Lists | Replies sit flat under their root, and resolved threads (and decided suggestions) are listed apart. | inside | useMarginItems groups replies flat under their root and separates resolved roots |
| MRG-82 | Lists | Replies written in the same second are ordered by their real time, not by their timestamp text. | inside | replies written in the same second follow their times, not their timestamp strings |
| MRG-83 | Lists | Unplaced threads written in the same second list newest first. | inside | unplaced threads written in the same second list newest first by time |
| MRG-84 | Lists | Comments written at the same instant are ordered by id. | inside | comments written at the same instant are ordered by id |
| MRG-85 | Lists | A "Resolved (N)" toggle counts resolved threads plus folded asks and shows a "Resolved" section while it is on. | changed | The toggle is "Resolved N" in the column's head, pressed while on |
| MRG-86 | Lists | Retracted, withdrawn and declined asks fold behind the resolved toggle; an open ask never folds. | inside | the margin folds a declined ask away with the retracted and the withdrawn |
| MRG-87 | Lists | Selecting or opening a resolved thread turns the resolved toggle on. | | |
| MRG-88 | Lists | A thread whose reply has a send out or refused stays in the list it was in while someone resolves or reopens it. | | |
| MRG-89 | Lists | With nothing to list and nothing loading, the tab says "No comments, asks, or suggestions on this document." | | |
| MRG-90 | Column | With no issue or document open, the margin says "Open an issue or document to review its margin." | | |
| MRG-91 | Lists | A document opened at its current name lists that document's comments, and none of another document's. | inside | the margin of a document opened at its current name, not its slug, lists that document's comments |
| MRG-92 | Threads | A collapsed card shows the quoted document text, a two-line preview of the root, and " · edited" beside it when the root was edited. | | |
| MRG-93 | Threads | A collapsed card with replies says "N reply" or "N replies" and " · last reply" with its time. | | |
| MRG-94 | Threads | A collapsed preview flattens a list-only body onto one line. | | |
| MRG-95 | Threads | Pressing a collapsed card expands its thread; on a desktop, opening one thread closes the one open before. | | |
| MRG-96 | Threads | An expanded card shows the quoted text, the root's body as Markdown, a byline of author, time and edited mark, and a copy-reference button. | changed | The byline is one line with no buttons; Copy reference is in each post's More menu, beside Edit and Copy link, at the thread's top right and each reply's |
| MRG-97 | Threads | An agent author or resolver links to its live conversation. | | |
| MRG-98 | Threads | Inline code renders as code, and a comment that names several references shows a card for each. | | |
| MRG-99 | Threads | Replies are listed flat under the root in a "Replies" list. | | |
| MRG-100 | Threads | A reply that quotes a passage shows it as its author's, says when that post was removed, and marks it edited when it was. | | |
| MRG-101 | Threads | A reply's quote of the root marks an edited root edited, and a standing root carries no mark. | | |
| MRG-102 | Threads | The reply box sits beside the newest message: under the root in newest-first order, at the foot in oldest-first. | | |
| MRG-103 | Threads | The reply box posts to the thread's root; Ctrl+Enter sends; a document's thread posts to the document's route. | | |
| MRG-104 | Threads | Escape with an empty reply, or "Cancel reply", collapses the thread. | | |
| MRG-105 | Threads | An expanded thread is marked read once its newest reply has been on screen; a collapsed one marks nothing. | | |
| MRG-106 | Threads | An orphaned comment says "Text changed." with a "View original text" link to the document version it was made on, naming the comment. | | |
| MRG-107 | Threads | A deleted comment reads as deleted where its body was; its replies keep their own text. | | |
| MRG-108 | Threads | A deleted comment offers no Edit and its thread no reply box; a live reply under it keeps its Edit. | | |
| MRG-109 | Threads | A card's delivery controls sit outside the collapsed card's toggle and do not open it. | untested | No test can fail here: the fork's thread has no delivery controls, and upstream draws them only on a card the Conversation tab hosts, never in its margin |
| MRG-110 | Threads | On a closed issue a thread still takes and sends a reply, but Resolve, Reopen, Edit, Accept and Reject are hidden. | | |
| MRG-111 | Threads | The author of a comment sees "Edit" on it; any other reader does not. | | |
| MRG-112 | Threads | Edit opens an inline editor ("Edit comment") whose "Save" sends the new body; the comment then carries its edited mark. | | |
| MRG-113 | Threads | While any edit is saving, every Edit control in the margin is hidden and the reply boxes stay usable. | | |
| MRG-114 | Threads | A save that fails brings the Edit controls back and keeps the edited text in the editor. | | |
| MRG-115 | Threads | An edit kept over a comment deleted since closes and waits under the deleted line, saying "This comment was deleted, and Dispatch saves no edit of a deleted comment. Your unsaved edit is kept in this browser." | | |
| MRG-116 | Threads | "Copy my edit" puts the whole kept edit on the clipboard and draws none of it; "Discard my edit" drops it. | | |
| MRG-117 | Threads | A copy the browser refuses says "Your edit was not copied: this browser refused the clipboard. It is still kept here." | | |
| MRG-118 | Thread actions | An open expanded thread offers "Resolve"; a resolved one offers "Reopen" and says "Resolved by" its resolver and the time. | changed | Resolve and Reopen are icon buttons, "Resolve thread" and "Reopen thread", in the toolbar at the thread's top right, and `r` does the same to the selected thread |
| MRG-119 | Thread actions | A suggestion card shows a "Suggestion" label and the change as struck-out old text over inserted new text. | | |
| MRG-120 | Thread actions | An open suggestion offers "Accept" and "Reject" (named "Accept suggestion" and "Reject suggestion") on the collapsed and expanded card, once each. | | |
| MRG-121 | Thread actions | Accept or Reject on a collapsed card acts without selecting or expanding it. | | |
| MRG-122 | Thread actions | A decided suggestion says "Accepted by" or "Rejected by" its decider and offers no Reopen. | | |
| MRG-123 | Thread actions | An orphaned suggestion shows its change and "Text changed." but offers neither Accept nor Reject. | | |
| MRG-124 | Thread actions | A suggestion's note is previewed on one line; the default note "Suggested replacement." is not shown. | | |
| MRG-125 | Thread actions | On a phone a project document's sheet shows each suggestion's change with Accept and Reject without opening the thread. | | |
| MRG-126 | Thread actions | Resolve, Reopen, Accept and Reject change the card at once, before the server answers. | | |
| MRG-127 | Thread actions | A card whose action is saving is busy and says "Saving…", and every card's buttons stay clickable meanwhile. | | |
| MRG-128 | Thread actions | Actions reach the server one at a time in click order; a second press of the same action is ignored. | inside | two accepts in one tick reach the server one after the other, in click order |
| MRG-129 | Thread actions | A failed action drops the presses queued behind it and shows its error on the card. | inside | a failed action drops the clicks queued behind it and shows its error |
| MRG-130 | Thread actions | A failed action shows the server's reason, and offers "Retry" only when retrying can succeed. | inside | a failed action carries the API's reason, and a refusal of what it writes offers no retry |
| MRG-131 | Thread actions | A queued action that fails reloads the comments the action before it changed. | inside | a chained action that fails refetches the comments its predecessor's success could not |
| MRG-132 | Thread actions | An action the reader stopped says Retry makes it again, not that it failed. | inside | an action the reader stopped says Retry makes it again, not that it failed |
| MRG-133 | Thread actions | The shell's indicator names each action as "Comment resolved", "Comment reopened", "Suggestion accepted" or "Suggestion rejected". | | |
| MRG-134 | Composer | Comment, Suggest or Ask in the document's selection bar opens the margin's "Comment composer" over the selected words, quoting them. | | |
| MRG-135 | Composer | The composer opens on the Comments tab, takes the focus the first time it is on screen, and is scrolled into view. | | |
| MRG-136 | Composer | Sending the compose closes it and keeps its highlight in the document; closing it unsent takes the highlight out. | | |
| MRG-137 | Composer | The composer's Comment, Suggest and Ask switch retypes its highlight in the document and sends under the new highlight. | | |
| MRG-138 | Composer | A kind switch on a highlight that is gone says "That highlight is gone from the document. Close this composer and select the text again." | | |
| MRG-139 | Composer | A suggestion over words that cannot carry one says "A suggestion needs whole words inside one table cell. Comment or ask about this selection instead, or close this composer and select again." | | |
| MRG-140 | Composer | Comments, asks and suggestions are sent with the document's highlight id; a project document's go to the document's routes. | | |
| MRG-141 | Composer | On a closed issue the composer names the text by quote and occurrence and offers only Comment; its kind switch says "This comment names its text by quote, with no highlight to change. Close this composer and select the text again." | | |
| MRG-142 | Composer | An ask compose takes option rows ("Add option", "Remove option N"), "Allow multiple" and an urgency, and sends them. | | |
| MRG-143 | Composer | Files dropped on the composer are uploaded and their references inserted, and Save waits for every upload. | | |
| MRG-144 | Composer | A sent suggestion or ask leaves no replacement or options behind. | | |
| MRG-145 | Composer | Close or Escape over anything typed (body, an option, only a suggestion's replacement or reason) asks "Discard draft?"; only Discard drops it. | | |
| MRG-146 | Composer | A replaced or closed compose's highlight is taken out of its own document, and only that document. | | |
| MRG-147 | Composer | A compose closed while its document's editor is still binding has its highlight taken out once the editor binds. | | |
| MRG-148 | Composer | One compose is open per document; a compose on another document leaves the first open, with its highlight, for the reader's return. | | |
| MRG-149 | Composer | A newer selection while the compose's send is out brings that compose back on screen saying "Still sending this one. Select the text again once it's sent." and takes the newer highlight out. | | |
| MRG-150 | Composer | An unsent ask or suggestion compose ends when its issue closes. | inside | Margin hides an open ask composer when its issue closes |
| MRG-151 | Composer | An unsent comment compose stays when its issue closes, drops Suggest and Ask, and still sends. | | |
| MRG-152 | Composer | Moving to another document hides the composer, which stays held for its own document. | inside | Margin hides an open composer when navigating to a different artifact |
| MRG-153 | Composer | A refused compose's Retry sends again to the same highlight and keeps it. | | |
| MRG-154 | Composer | A refused send shows the server's words, such as "Couldn't send — the server is down", with its draft kept. | | |
| MRG-155 | Drafts kept | A reply typed, refused or stopped is kept after "Cancel reply" or Escape; the closed card says it is kept and offers "Reply" to go on. | | |
| MRG-156 | Drafts kept | On a phone, a thread's reply typed, refused or stopped comes back in its thread after Back. | | |
| MRG-157 | Drafts kept | Opening another thread and coming back finds the first thread's reply as it was left. | | |
| MRG-158 | Drafts kept | A reply kept under a root deleted since is drawn by itself with "Discard my draft", and no Reply to go on with it. | | |
| MRG-159 | Drafts kept | A compose left mid-send keeps its draft, its refusal and its highlight for the reader's return. | | |
| MRG-160 | Drafts kept | A compose opened after leaving a document mid-send stays open when that other send lands. | | |
| MRG-161 | Drafts kept | A newer compose on the same document offers the earlier compose's draft beside its empty, read-only field with "Use my draft" and "Discard my draft"; only the reader's press takes or drops it. | | |
| MRG-162 | Drafts kept | Sending while a draft is offered is refused with "Use your draft or discard it before you send." | | |
| MRG-163 | Drafts kept | A stopped compose that gives way is offered saying it may have been delivered, and says so until discarded. | | |
| MRG-164 | Drafts kept | "Use my draft" on an ask's draft puts back its options and settings with its question, and the offer names it as an ask. | | |
| MRG-165 | Drafts kept | A suggestion compose offering a draft when its issue closes stays with only "Discard my draft", and ends once it is dropped. | | |
| MRG-166 | Drafts kept | With no compose open on the document, each draft kept for its words is listed: "You wrote this draft for the words “…”. It is kept here, and offered in the next compose you open on this document:" with "Discard my draft". | | |
| MRG-167 | Drafts kept | A compose's and a thread reply's drafts come back after the page is reloaded, and after signing in again after a lapse. | | |
| MRG-168 | Drafts kept | A reply typed into an answered ask's thread survives switching to Pinned and back. | | |
| MRG-169 | Drafts kept | An ask draft survives the parent drawing again, a width change, and a move between desktop and compact layouts. | | |
| MRG-170 | Drafts kept | An open composer stays mounted, hidden, under the Pinned tab, the collapsed rail and a phone thread. | | |
| MRG-171 | Changed meanwhile | When the server refuses a send because its highlight is gone, the margin marks the same words again and sends once more under a key of its own. | | |
| MRG-172 | Changed meanwhile | While it does, the composer says "Re-attaching this comment to the text you selected, and sending it again…" (with the kind's own word), never the server's words. | | |
| MRG-173 | Changed meanwhile | A second refusal after the margin re-marked the words shows the server's own words, with no further retry. | | |
| MRG-174 | Changed meanwhile | When the words can no longer be found, the composer says the text "was changed or deleted" and keeps the draft. | inside | only the refusal for words that read nowhere says they were changed or deleted |
| MRG-175 | Changed meanwhile | Every re-attach refusal names what the reader is writing in its own word: comment, ask or suggestion. | inside | no re-anchor refusal calls an ask or a suggestion a comment, and each keeps the draft |
| MRG-176 | Changed meanwhile | A refusal for changed surrounding text says the surroundings changed, not the words. | inside | the refusal for changed surroundings tells the reader what did change, and what did not |
| MRG-177 | Changed meanwhile | A refusal for two readings nothing tells apart says why and claims no edit. | inside | the refusal for readings nothing tells apart says why, and claims no edit |
| MRG-178 | Changed meanwhile | A refusal for readings nothing was kept to tell apart claims no likeness, edit or move. | inside | the refusal for readings nothing was kept to tell apart claims no likeness, edit or move |
| MRG-179 | Changed meanwhile | A refusal that arrives before the document's editor binds is recovered once it binds, within 10 seconds. | | |
| MRG-180 | Changed meanwhile | A Retry pressed while the document is still binding leaves one re-written highlight, not two. | | |
| MRG-181 | Changed meanwhile | With no document open to re-mark in, the composer says the document "is not open" and to open it and send again. | inside | the refusal for a document that is not open says so, and names opening it as the way out |
| MRG-182 | Changed meanwhile | The margin's own re-send carries what the reader typed while it waited. | | |
| MRG-183 | Asks | Open asks on the issue or document are listed under "Needs you", above the decided asks, whatever their place in the document. | | |
| MRG-184 | Asks | Each ask is drawn as a compact ask card, marked read on sight, with no link to the document. | | |
| MRG-185 | Asks | An open ask is answered in the card by its options and "Answer", or by "Add a note or answer in your own words"; the answer sends the selected options. | | |
| MRG-186 | Asks | An answered ask moves from "Needs you" to the decided asks as the same card, without the live event feed. | | |
| MRG-187 | Asks | A reader who opens the page after the answer sees the decided ask with "Answered by" and its answer. | | |
| MRG-188 | Asks | A reply to an ask is drawn once, inside the ask's own thread, and never also as a comment card. | inside | a reply to an ask renders exactly once in the margin, not also as a standalone comment |
| MRG-189 | Asks | An orphaned ask links "View original text" to the document version it was made on, naming the ask. | | |
| MRG-190 | Asks | A selected or hovered ask card is ringed. | | |
| MRG-191 | Asks | A project document's margin reads its asks and comments from the document's routes, shows no pinned items, and is never closed. | inside | a document owner loads asks and comments from the artifact routes, hides pinned, and is never closed |
| MRG-192 | Decisions | Beside the issue's spec, each decision of `decisions.md` is a card at every spec block it links, in the spec's order; replaced decisions are left out. | inside | each decision is a margin item beside every spec block it links, in the spec's order |
| MRG-193 | Decisions | Any other document of the issue, or a spec not on screen, shows no decisions. | inside | an issue document that is not its spec reads no decisions and shows none |
| MRG-194 | Decisions | A decision card says "Agent's decision" or "A person's decision" and links its heading to the decision in `decisions.md`. | | |
| MRG-195 | Decisions | An unsure decision says "Unsure" and is drawn in the unsure colour with a thick left border. | | |
| MRG-196 | Decisions | The card is named "Decision: " and its heading's plain words, also before the Markdown engine has loaded and when the heading holds markup. | | |
| MRG-197 | Decisions | A `#id` in a decision's heading or text names the question of the decisions document. | | |
| MRG-198 | Decisions | A decision card shows a three-line preview of its text. | | |
| MRG-199 | Decisions | Selecting a decision card selects it and lights its spec block. | | |
| MRG-200 | Decisions | The decisions' region follows its card's height when the card resizes, with no new render. | inside | the decisions' region follows its card's height when the card resizes, with no render |
| MRG-201 | Pinned tab | The Pinned tab lists each pinned conversation card and pinned event with its body, its byline and an "Unpin" button. | | |
| MRG-202 | Pinned tab | With nothing pinned the tab says "No pinned items." | | |
| MRG-203 | Pinned tab | Pinned event bodies are drawn as Markdown, and a pinned lifecycle event can still be unpinned. | | |
| MRG-204 | Pinned tab | A pinned card's agent byline links to its live conversation. | | |
| MRG-205 | Pinned tab | A pinned post that was deleted says so in place of its body; an edited one marks its byline edited. | | |
| MRG-206 | Pinned tab | A pinned post edited and then deleted reads as deleted, with no edited mark. | | |
| MRG-207 | Pinned tab | Pinned cards whose reload fails keep what they showed and read as edited, then deleted, as corrections arrive. | | |
| MRG-208 | Pinned tab | Pinned events are read in batches of 50 ids and listed in event order, and only while the Pinned tab is open. | inside | pinned lookup chunks 51 ids and combines results by sequence |
| MRG-209 | Column | An issue margin still loading its issue says "Loading margin…"; one that failed says "Could not load this issue's margin." with Retry. | | |
| MRG-210 | Errors and live updates | A failed read of the asks says "Could not load this document's asks." with Retry. | | |
| MRG-211 | Errors and live updates | A failed read of the comments says "Could not load this document's comments." with Retry, in place of the thread list. | | |
| MRG-212 | Errors and live updates | A read of the comments made while an action is out waits for that action's answer, so the card does not flicker back. | inside | a read of the comments asked while a resolve is out waits for its answer, and the margin shows what it reads then |
| MRG-213 | Errors and live updates | A comment another person writes while an action is out shows once that action's own event has come. | inside | a comment somebody else writes while a resolve is out shows once the resolve's own event has come |
| MRG-214 | Errors and live updates | A finished action reloads the comments and the issue or document, so other views catch up. | | |
| MRG-215 | Asks | An open ask in the margin shows its question, its urgency ("Blocking", "High", "Medium" or "Low"), who asked and when, and "Asked of <login>" or "Asked of nobody". | | |
| MRG-216 | Asks | A person hands an open ask to someone else with "Hand this question to", from the margin. | | |
| MRG-217 | Asks | "Reaches N" (folded) lists who the open ask reaches, by follower, claim, route and subscription, with Unfollow and Unsubscribe; it reads "Reaches N + route (unknown)" while a route's reach is unknown. | | |
| MRG-218 | Asks | "Decline to answer" declines the open ask with a reason; the declined ask then folds behind the resolved toggle. | | |
| MRG-219 | Asks | An option that needs words, or Other, opens the reader's own words; "Ask back" puts a question back to the asker instead of answering. | | |
| MRG-220 | Asks | An ask's replies form a thread under it, with one reply box. | | |
| MRG-221 | Asks | The margin's open-ask count is what waits on the reader, and the compact bar names it. | | |
| MRG-222 | Column | The head's "Needs you" button says how many open asks wait on the reader, and each press selects the next one in the document's order, going round; with none it is not drawn. | | |
| MRG-223 | Column | On a document `j` and `k` select the next and the previous open ask, and the button's tooltip names the key; an issue's page keeps `j` and `k` for its outline. | | |
| MRG-224 | Column | With no open ask the head has no Needs you, and `j` selects nothing. | | |
