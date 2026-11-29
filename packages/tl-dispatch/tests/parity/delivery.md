# Delivery

The Delivery page, `/delivery`: its window, its timeline and its setup, against upstream's `features/delivery/DeliveryPage.tsx`, `WindowControl.tsx`, `Timeline.tsx`, `MeasuresPanel.tsx` and `PipelinePage.tsx`.
This list holds the window, the timeline's ways to reach a day and a run, and the pages before Delivery is set up; it is not yet a full list of upstream's page.
`scripts/check-parity.ts` holds it to the tests. Each row of a rebuilt region gets a test whose name starts with its ID.

| Region | Rebuilt |
| --- | --- |
| Window | yes |
| Timeline | yes |
| Setup | yes |
| Freshness | yes |
| Filters | yes |
| Session groups | yes |
| Measures | yes |
| Display | yes |

| ID | Region | Item | Mark | Note |
| --- | --- | --- | --- | --- |
| DLV-1 | Window | A preset (the last 7, 14, 28 or 84 days) writes `?window=`, and the 28-day default writes none. | | |
| DLV-2 | Window | A custom range of whole UTC days writes `?from=` and `?to=`, its last day included. | | |
| DLV-3 | Window | A range the address names is the control's, its two dates filled in. | | |
| DLV-4 | Window | A range that ends before it starts, or spans over 84 days, is refused with the reason, and nothing is written. | | |
| DLV-5 | Timeline | A drag across the chart narrows the window to the span dragged, the wheel pans it and Ctrl+wheel zooms it. | changed | The fork draws the window's days as two lanes of columns with no drag, pan or zoom: a click on a day's column narrows the window to that UTC day, and any other span is set in the header's custom range (DLV-2). |
| DLV-6 | Timeline | A click on a run's mark, a deploy or a failure, opens its drill-down, which links to the run. | changed | The fork lists the window's runs under the chart, the failed first, each row saying what the run did and opening the run; the run's jobs, which the drill-down listed, are read on the run's own page. |
| DLV-7 | Setup | Until Dispatch has delivery settings, the page shows the settings form, empty and unread, in the timeline's place and no window; a save brings the timeline. | | |
| DLV-8 | Setup | Until then, the Pipeline page says it reads the delivery timeline's repository and workflows, and links to set it up. | | |
| DLV-9 | Freshness | One line names each source (PRs, Deploy runs, PR CI, Dispatch, Agents, Events) with how long ago it was checked, and the ages move each second. | | |
| DLV-10 | Freshness | A source whose last check failed, or that has had no check for three reconcile passes, is red, with its error in the text and on hover; a hidden status line names the red sources and changes only when one turns red or recovers. | | |
| DLV-11 | Freshness | While the page's live socket is open, the reconciled and event sources say Live, aged by the last change; while it is lost they say Reconnecting, in red. | | |
| DLV-12 | Freshness | The pull requests GitHub can no longer give are counted on a red row of their own. | | |
| DLV-13 | Freshness | The Pipeline page shows the same line from its own answer. | | |
| DLV-14 | Filters | The search box finds pull requests by title or id: it writes `?q=` as it is typed, and Dispatch is asked once the typing rests; a search of spaces writes none. | | |
| DLV-15 | Filters | Nine facets narrow the window (Rework, Deployed, Repository, Parent agent, Session, Dispatch issue, Priority, Component, Author), each value with the count Dispatch gives it, Rework and Deployed in their order and the rest busiest first; a facet with no value in the window and none picked is left out, and a picked value the window lacks stays listed. | changed | Upstream draws the nine as a column of pickers beside the chart, each with its own search box. The fork lists them in one Filter menu in the header, as the Agents page does: a field opens its values, and a field of more than seven values gets the box that narrows them. |
| DLV-16 | Filters | A picked value writes its facet's key once for each value (`?repo=a&repo=b`), and Dispatch reads the timeline with the facet applied under its own parameter (`parent_agent` for Parent agent). | | |
| DLV-17 | Filters | A value reads in words: a placeholder by its cause (No issue, No priority, No component, No session), an issue with its title, a component by its title with how many sub-components picking it includes, and a session group by its name. | | |
| DLV-18 | Filters | What is picked is shown, and can be cleared one facet at a time. | changed | Upstream's picker says how many values it holds and is cleared value by value; the fork names each picked facet in a chip under the header, its values in words, and the chip's × clears the facet. |
| DLV-19 | Filters | A change of window keeps the filters, and a change of filter keeps the window. | | |
| DLV-20 | Session groups | The groups that Parent agent counts by open in an editor at the right edge, which lists the window's sessions, the busiest first, each with its pull requests, its group and its live link. | changed | Upstream opens it from Edit groups under the Parent agent picker; the fork's Filter menu holds Edit session groups… under its facets, since a field there lists only values. |
| DLV-21 | Session groups | Ticked sessions and a name make a new group; once it lands, the name and the ticks clear. | | |
| DLV-22 | Session groups | A group is renamed, takes the ticked sessions it lacks, loses a member, or is deleted, each in one request, and every button that changes the groups waits while one is out. | | |
| DLV-23 | Session groups | A refusal shows as Dispatch wrote it, naming the change it refused, and goes once the group it was about is renamed or removed. | | |
| DLV-24 | Session groups | A group Dispatch made but whose answer it lost is said to be made, the form clears, and a second press makes nothing. | | |
| DLV-25 | Measures | The change failure rate is per deploy, to two decimals, and says how far it goes if every pending flag is confirmed, with that bound's own verdict, and how many deploys hold a confirmed break and how many only unreviewed flags; with no flag source it says the flags arrive with flag confirmation. | changed | Upstream colours the bound by its verdict; the fork says it in words after the bound. |
| DLV-26 | Measures | Merge to production is judged for every change, by its longest, and shows its median and its max; whether the median meets the target is said apart. | changed | Upstream shows the max as a second large figure in the verdict's colour; the fork gives it after the p90, the card's badge being the verdict on it, and says the median's verdict in words. |
| DLV-27 | Measures | The deploy runs that reached production say how many runs were cancelled and are not counted. | | |
| DLV-28 | Measures | The P0 issues with no owner are counted on their target, as of the answer's time, the first six by key, each opening its issue, and the rest as a number whose keys show on hover. | changed | Upstream gives each key the issue's title on hover; the fork's key previews the issue on hover, as every issue reference does. |
| DLV-29 | Measures | Under the cards a strip keeps five more measures in view (deploy frequency, merge to production, the change failure rate per pull request, time to restore, rework share), and a fold opens each measure by each definition: deploy frequency, the lead time from merge, from first commit and from opening, the change failure rate per pull request and per deploy, time to restore and rework share. | changed | The fork says each definition's name in words ("Lead time, first commit → production" for "Lead time (first commit → prod)"). |
| DLV-30 | Measures | The fold's table counts each UTC day's deploys, concluded runs, runs that reached production, run success and cancelled runs, newest first; a finished day that misses a target says so, and the day still running is muted. | changed | Upstream colours each finished day's deploys and run success green or red; the fork marks only a missed figure, in the danger colour, since a met one needs no mark, and says the running day is "so far" as the bars do, for "partial". |
| DLV-31 | Display | The merges are coloured by Repository, Author, Priority, Component or Parent agent (`?colorBy=`, none for Repository), the timeline splits them into lanes (`?lanes=1`), and, coloured by Parent agent, the values chosen have their own colour and lane (`?agents=`, once for each); a change keeps the window and the filters, and a filter keeps the display. | changed | Upstream sets them in a row over the chart: a select, a switch and a picker. The fork holds them in one Display menu in the header, beside Filter: the colours as choices, Swimlanes as a tick, and the chosen agents in a submenu that lists them as the Filter menu lists a facet's values. |
| DLV-32 | Display | A value keeps its colour by the window's counts, the busiest first, whatever the filters show, and placeholders (No issue and the like) are grey; each merge's dot takes its value's colour. | changed | Upstream had ten colours and drew a merge's dot on the chart; the fork has five series colours, a sixth value on sharing Other, and colours each merge's row, under a key that names each value's colour. |
| DLV-33 | Display | Coloured by Parent agent with values chosen, those take the colours in the order chosen and every other value shares Other; the values offered are the busiest first, in words, and a chosen one the window lacks stays offered. | | |
| DLV-34 | Display | With swimlanes, the merges split into one lane a value (priority in P0-P3 order, any other facet busiest first), the rest folded into Other, then one lane a placeholder value; a facet filtered by its own values shows exactly those. | changed | Upstream drew a column of dots a value and folded the lanes past what the chart's width held; the fork draws each value's merges a day as a lane of bars, named with its colour, folds past six lanes, and gives what waits for production its own lane, where upstream drew its line across the lanes. |
| DLV-35 | Display | With agents chosen, each chosen agent the window holds has its lane, in the order chosen, and every other value shares the Other lane. | | |
