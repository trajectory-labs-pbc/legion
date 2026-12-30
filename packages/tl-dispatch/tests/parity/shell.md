# Shell

The duties of upstream's shell (`app.tsx`) that the new shell does, each copied or rebuilt.
A row's region is the group of duties it belongs to.
The fork draws the whole shell, so each region is rebuilt, and each row needs a test whose name starts with its ID.
A row with no test yet is marked `untested`; the mark goes when the test comes, and no row has it at the exit of the foundation and shell phase.
The package's README, "Checks", has the rules.

| Region | Rebuilt |
| --- | --- |
| Providers | yes |
| Background parts | yes |
| Writes | yes |
| Sign-in | yes |
| Layout | yes |
| Recovery | yes |
| Routes | yes |
| Issue frame | yes |

| ID | Region | Item | Mark | Note |
| --- | --- | --- | --- | --- |
| SHL-1 | Providers | The query client and the router | changed | Its retry policy, `readRetry`, applies to every read, upstream's components included. It does not ask again by itself a 400, a 403, or a 404 other than the rolling-release 404, which the client answers once a route stays missing through its own retries; upstream's `queryRetry` asks a 400, a 403 and every 404 but `SOURCE_NOT_FOUND`, `FEATURE_OFF` and `DELIVERY_NOT_CONFIGURED` again up to twice. Every other failure, the rolling-release 404 included, keeps upstream's policy |
| SHL-2 | Providers | `KeymapProvider` | | |
| SHL-3 | Providers | `MarginProvider` | | |
| SHL-4 | Providers | `ReferenceNamesProvider` | | |
| SHL-5 | Providers | `MarginSlotProvider` | | |
| SHL-6 | Providers | `ShellNavigationContext` | | |
| SHL-7 | Providers | `ShortcutHelpOpener` | | |
| SHL-8 | Providers | `TextAskCard` | | Its test finds the card; no test yet answers a text ask |
| SHL-9 | Background parts | `AgentRegistryPoller` | | |
| SHL-10 | Background parts | `RefPreviewHost` | | |
| SHL-11 | Background parts | `InboxDrawer` | | |
| SHL-12 | Background parts | `useRecordRecents` | | |
| SHL-13 | Background parts | The pinned agents | | |
| SHL-14 | Writes | The write store's resume | | |
| SHL-15 | Writes | `PendingWritesIndicator` | | |
| SHL-16 | Writes | `DraftsNotKept` | | |
| SHL-17 | Writes | `KeptWrites` | | |
| SHL-18 | Writes | The draft stores' sign-in and sign-out | | |
| SHL-19 | Writes | The import that registers the write kinds | | |
| SHL-20 | Sign-in | The live event feed (`useEventFeed`) | | |
| SHL-21 | Sign-in | The sign-in channel's listener | | |
| SHL-22 | Sign-in | The cache clear on a 401 | | |
| SHL-23 | Sign-in | The sign-in page | | |
| SHL-24 | Sign-in | The connection-error page | | |
| SHL-25 | Sign-in | The loading page | | |
| SHL-26 | Sign-in | Sign-out with unsent changes | | |
| SHL-27 | Layout | Live views mounted outside the routes | | |
| SHL-28 | Layout | The margin column | | |
| SHL-29 | Layout | The Details drawer | | |
| SHL-30 | Layout | The routes that fill the viewport | | |
| SHL-31 | Layout | `#main-content` with the skip link | | |
| SHL-32 | Layout | The focus move to `<main>` on a page change | | |
| SHL-33 | Layout | The connection pill | | |
| SHL-34 | Layout | The preference `shell.sidebar` | | |
| SHL-35 | Layout | The preference `shell.margin` | | |
| SHL-36 | Layout | The preference `shell.margin-width` | | |
| SHL-37 | Recovery | `DeploymentResilience` | | |
| SHL-38 | Recovery | `installChunkFailureRecovery` | | |
| SHL-39 | Recovery | The inline script in `index.html` | | |
| SHL-40 | Recovery | The two `ErrorBoundary`s | | |
| SHL-41 | Routes | The Inbox route, which serves `/` and `/credentials/*` except `/credentials/machine` | | |
| SHL-42 | Routes | The `/replies` redirect | | |
| SHL-43 | Routes | The Suspense fallbacks | changed | A page that is not an issue's loads with no issue tabs, and its skeleton shows after 200 ms; upstream shows an issue page's tabs on every page but the frame, at once |
| SHL-44 | Issue frame | The outline issue page's frame and icon rail | | |
| SHL-45 | Layout | On a phone, the Inbox's own bar in the top bar's place once the Inbox draws it (`ShellNavigation`'s `hold`) | | |
| SHL-46 | Routes | Where the reader draws today's issue page, an address only the new page knows (`unknownToShell`) names no issue and no project: no sidebar row is the page, and a new issue preselects no project | | |
| SHL-47 | Providers | `KeepNewIssuePage`: `?issue_page=new` kept on the moves and links within that issue | | |
| SHL-48 | Layout | Both Inboxes fill the viewport from 1024 px, and below that while the reader has a row open (`useInboxFillsViewport`, `useInboxFillsWindow`) | | |
| SHL-49 | Sign-in | At a former address of Dispatch, the page that names its new one, and closes the notifications the former one showed | | |
| SHL-50 | Sign-in | Signing in returns to the page the person was at (`?next=`) | | |
| SHL-51 | Sign-in | The sign-in link is described by the changes that leaving drops | | |
| SHL-52 | Sign-in | A sign-out first takes this browser's push device off, for 5 seconds at most | | |
| SHL-53 | Background parts | `PushBrowser`: the installed app's badge, and the notifications of asks that no longer wait | | |
| SHL-54 | Background parts | The inbox drawer's code loads as it first opens, and a move to another page closes the drawer | | |
| SHL-55 | Background parts | The move of this browser's old pins passes over an agent the person cannot see, and keeps only the pins not moved | | |
| SHL-56 | Background parts | `LinkClickHost`: a link in a Markdown body opens in the app | | |
| SHL-57 | Background parts | The Markdown engine, on a page that draws Markdown, and the panels' code load after the paint | | |
| SHL-58 | Layout | Today's issue page's Threads tab (`?threads=1`) fills the viewport from 1024 px; below that its list scrolls with the page, to its foot | | |
| SHL-59 | Layout | The status corner keeps to main's column, off the sidebar and the margin | | |
| SHL-60 | Recovery | A Reload saves the open documents first; while edits stay unsaved it says so, and a second press reloads | | |
| SHL-61 | Recovery | The inline script hands a failed asset to the app's own recovery once that is in place | | |
| SHL-62 | Routes | The page's code starts to load while the sign-in check is out | changed | The Inbox's alone, which upstream took out of the entry; every other page's starts once the shell draws it |
| SHL-63 | Providers | `KeepIssueParameter`: `?threads=1` kept on the moves and links within that issue | | |
| SHL-64 | Sign-in | A refused sign-out's line stays while its Retry runs | changed | Its Retry keeps the focus; upstream takes the line away and moves the focus to Sign out, which the fork keeps in a menu |
| SHL-65 | Layout | A go-to key ends the press on the page it leaves, so its late answer moves no focus | | |
| SHL-66 | Routes | A redraw of the shell at the same address does not redraw the page | | |
| SHL-67 | Providers | The web app manifest and touch icon, which let Dispatch install as an app | | |
