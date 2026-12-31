# Machine login

The machine login page, `/credentials/machine`, which the fork rebuilt.
This list holds only the items that the page's tests already named by ID, so it is an inventory of those tests, not yet a full list of upstream's page.
`scripts/check-parity.ts` holds it to the tests.

| Region | Rebuilt |
| --- | --- |
| Route | yes |
| Code form | yes |
| Machine logins | yes |
| Revoke | yes |

| ID | Region | Item | Mark | Note |
| --- | --- | --- | --- | --- |
| MLR-01 | Route | A Dispatch without the device grant shows the fork's not-found page | | |
| MLR-02 | Route | A Dispatch with the device grant shows the machine login page | | |
| MLR-03 | Route | One page skeleton after 200 ms while the capabilities answer or the page's code is out, kept through the hold once shown | changed | Upstream draws nothing while the answer is out, then the outlet's fallback while the page's code loads |
| MLR-04 | Route | A failed capabilities read says so, and Retry asks again where asking again can work | changed | Upstream's route shows its not-found page for every failed read. Here a failure that a second ask can clear says so, with Retry |
| MLR-05 | Route | The logins list is read beside the capabilities read, not after the page mounts | | |
| MLR-06 | Route | A revisit with the answer cached and the page's code loaded draws the page at once | | |
| MLR-07 | Route | A page's code that fails to load shows the page's error | | |
| MLR-08 | Route | A Dispatch without the device grant, or a failed capabilities read, shows its own answer though the page's code failed to load | | |
| MLR-09 | Route | A visit, or a new capabilities read, after the page's code failed to load loads the code again | | |
| MLR-10 | Route | A refused capabilities read says so, with no Retry | changed | Upstream's route shows its not-found page; a 403 here says the reader cannot see the page |
| MLR-11 | Route | A capabilities read the server cannot find shows the not-found page | | |
| MLR-12 | Route | A logins list refused before the route mounts again loads, with no failure, until the server answers again | | |
| MLP-01 | Code form | Look up, then Approve, posts the looked-up code | | |
| MLP-02 | Code form | A lookup failure shows under the code field | | |
| MLP-03 | Code form | Look up, then Deny, posts the looked-up code | | |
| MLP-04 | Code form | A pending service login offers Deny alone | | |
| MLP-05 | Code form | A lookup the reader stopped says it may have been made | | |
| MLP-06 | Code form | An approval the reader stopped says it may have been made | | |
| MLP-07 | Code form | A denial the reader stopped says it may have been made | | |
| MLP-08 | Code form | Approve keeps the focus while it is out, Deny waits for it, and a refusal is announced | | |
| MLP-09 | Code form | Look up waits for a code, keeps the focus while it is out, and a refused lookup is announced | | |
| MLP-10 | Code form | Deny keeps the focus while it is out, Approve waits for it, and a refusal is announced | | |
| MLP-11 | Code form | A Dispatch sign-in shows its asked scopes and sends the ticked subset | | |
| MLP-12 | Code form | An approved Dispatch sign-in names the scopes Approve sent, not the ones it asked | | |
| MLP-13 | Code form | An approved Dispatch sign-in with a reason names it beside its host | | |
| MLP-14 | Code form | An approval still out keeps the scopes its press sent, whatever the boxes hold after | | |
| MLP-15 | Code form | A Dispatch sign-in's unknown scope shows as its word, unticked, and is sent only once ticked | | |
| MLP-16 | Code form | A Dispatch sign-in asking for p0 draws it unticked, and Approve without ticking it sends no p0 | | |
| MLP-17 | Code form | A Dispatch sign-in's p0, once ticked, is sent with the approval | | |
| MLP-18 | Code form | A Dispatch sign-in that asks for no scope says so, and only what approving it allows | | |
| MLP-19 | Code form | A Dispatch sign-in looked up once approved names what it asked for, not what was approved | | |
| MLP-20 | Code form | While the code field holds the code looked up, it names the failed lookup as its description, and is invalid only when the server refused that code | changed | Upstream draws the failure under the field without tying it to the field (rules FM2 and FM11) |
| MLP-21 | Code form | A Dispatch sign-in's approval refused for a scope shows under the decision buttons and marks no box | | |
| MLP-22 | Code form | A box-approve request shows its machine, its key and one unticked approve box, and no lifetime or policy | | |
| MLP-23 | Code form | A box-approve request's approve, once ticked, is sent with the approval | | |
| MLP-24 | Code form | A box-approve request approved with approve unticked sends no scope, and the broker's refusal shows | | |
| MLP-25 | Code form | Deny on a box-approve request posts the code and refreshes no list | | |
| MLP-26 | Code form | An approved box-approve request says it holds approve, names no credential and refreshes the sign-ins | | |
| MLP-27 | Code form | A record from a broker that sends no thumbprint draws, with its decision buttons | | |
| MLP-28 | Code form | The code of a lookup, an approval or a denial still out is in no storage of the tab, and leaving the page still asks first | | |
| MLP-29 | Code form | Look up with no code takes the focus, says to enter the code and sends nothing | changed | Upstream also shows the reason in a tooltip; here it is the button's description alone (rule KB12) |
| MLP-30 | Code form | A Dispatch sign-in asking for issue-create offers and approves Create issues alone | | |
| MLD-01 | Code form | After Approve succeeds, the page shows the decision and no decision buttons | | |
| MLD-02 | Code form | After Deny succeeds, the page shows the decision and no decision buttons | | |
| MLD-03 | Code form | A looked-up login already approved shows its decision and no decision buttons | | |
| MLD-04 | Code form | A looked-up login already denied shows its decision and no decision buttons | | |
| MLD-05 | Code form | A looked-up login that expired before the sweep offers no decision | | |
| MLD-06 | Code form | A looked-up login that expired after the sweep offers no decision | | |
| MLD-07 | Code form | A looked-up approved service's login says it starts worker pods as the service | | |
| MLD-08 | Code form | A box-approve request approved, denied, expired or revoked says so and offers no decision | | |
| MLS-01 | Machine logins | An expired login whose sessions still run is listed and marked so | | |
| MLS-02 | Machine logins | A revoke refreshes the live grants | | |
| MLS-03 | Machine logins | The page lists the reader's machine logins, and Revoke ends the one confirmed | | |
| MLS-04 | Machine logins | A service's login that someone else approved names its service and its approver | | |
| MLS-05 | Machine logins | A service's login from a broker that sends no subject shows as one a person approved | | |
| MLS-06 | Machine logins | A service's token login names its service account | | |
| MLS-07 | Machine logins | A person's pod login, by its account or by a role's namespace, reads as the reader's own pod and its token login | | |
| MLS-08 | Machine logins | Two logins of one service on one host are told apart by their credential IDs | | |
| MLS-09 | Machine logins | A login approved on the page joins the list | | |
| MLS-10 | Machine logins | A cut name or approver is a button that shows it in full in its tooltip | | |
| MLS-11 | Machine logins | A Dispatch sign-in is marked with its approved scopes, an unknown one as its word | | |
| MLS-12 | Machine logins | The list says who may revoke a login and what a revoke ends, beside what a sign-in is | | |
| MLS-13 | Machine logins | A Dispatch sign-in's row names its reason, and its Revoke asks about the sign-in | | |
| MLS-14 | Machine logins | A list still loading shows still skeleton rows after 200 ms, kept through the hold once shown | changed | Upstream shows the text "Loading machine logins…" at once |
| MLS-15 | Machine logins | A machine logins read the server cannot find says so, with no Retry | changed | Upstream's list offers Retry for every failed read; a 404 cannot change on a second ask |
| MLS-16 | Machine logins | A machine logins read the server refuses says so, with no Retry | changed | Upstream's list offers Retry for every failed read; a 403 cannot change on a second ask |
| RVL-01 | Revoke | The pressed Revoke shows that its revoke is out and keeps the focus | | |
| RVL-02 | Revoke | A double press on the question's Revoke sends one revoke | | |
| RVL-03 | Revoke | A refused revoke shows the broker's refusal under its row | | |
| RVL-04 | Revoke | A refused revoke's line goes once its row leaves the list | | |
| RVL-05 | Revoke | A revoke refreshes the list | | |
| RVL-06 | Revoke | A revoke the reader stopped says it may have been made | | |
| RVL-07 | Revoke | A list that fails to load says so, with a Retry | | |
| RVL-08 | Revoke | A revoked row hands the focus to a listed Revoke, or above the list | | |
| RVL-09 | Revoke | A loaded list whose refresh fails keeps its rows and says so | | |
| RVL-10 | Revoke | A revoked row hands the focus to a listed Revoke, not to a cut name drawn before it | | |
| RVL-11 | Revoke | A revoked row hands the focus to the next row's Revoke | | |
| RVL-12 | Revoke | The last row, once revoked, hands the focus to the row before it | | |
| RVL-13 | Revoke | While a revoke is out, every other Revoke is held, not disabled: it takes the focus, and a press asks nothing | | |
| RVL-14 | Revoke | A loaded list whose refresh is refused keeps its rows and says so, with no Retry | changed | Upstream's list offers Retry for every failed refresh; a 403, a 404 or a 400 cannot change on a second ask |
| RVL-15 | Revoke | A revoke that is made holds every Revoke until the list is read again | | |
| RVL-16 | Revoke | A list read that gets no answer after a revoke frees Revoke at the request deadline | | |
