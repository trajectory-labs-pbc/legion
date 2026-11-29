# Delivery

The Delivery page, `/delivery`: its window, its timeline and its setup, against upstream's `features/delivery/DeliveryPage.tsx`, `WindowControl.tsx`, `Timeline.tsx` and `PipelinePage.tsx`.
This list holds the window, the timeline's ways to reach a day and a run, and the pages before Delivery is set up; it is not yet a full list of upstream's page.
`scripts/check-parity.ts` holds it to the tests. Each row of a rebuilt region gets a test whose name starts with its ID.

| Region | Rebuilt |
| --- | --- |
| Window | yes |
| Timeline | yes |
| Setup | yes |
| Freshness | yes |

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
