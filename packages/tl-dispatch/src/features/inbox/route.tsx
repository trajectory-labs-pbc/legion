import { prefetchOf } from "@/data/prefetch";
import { lazyNamed } from "@/loading/lazy-named";
import { Redirect } from "@/navigation/page-link";
import { pageRoute } from "@/navigation/page-route";
import { routes } from "@/navigation/routes";
import type { AppPage, PageLayout } from "@/shell/page-layout";
import { inboxQuery } from "@/upstream/queries";

const InboxPage = lazyNamed(() => import("./page"), "InboxPage");

/** The Inbox fills the viewport while its reading pane shows, and its list meets the panel's
 *  edges; upstream's page pads itself. */
const INBOX_LAYOUT = {
  inbox: true,
  flush: true,
  fillsViewport: "reading-pane",
} as const satisfies PageLayout;

export const inbox = {
  id: "inbox",
  server: "upstream",
  routes: {
    home: pageRoute({
      ...routes.inbox.home,
      element: <InboxPage />,
      layout: INBOX_LAYOUT,
      prefetch: () => [prefetchOf(inboxQuery())],
      preload: InboxPage.preload,
    }),
    // The old Answers page is Done.
    answers: pageRoute({
      ...routes.inbox.answers,
      element: <Redirect page={routes.inbox.home} search={{ show: "done" }} />,
    }),
    // The old Replies page is the Inbox's threads.
    replies: pageRoute({
      ...routes.inbox.replies,
      element: <Redirect page={routes.inbox.home} search={{ type: "reply" }} />,
    }),
    // Upstream removed the Delivery page, and sends its address home.
    delivery: pageRoute({
      ...routes.inbox.delivery,
      element: <Redirect page={routes.inbox.home} />,
    }),
    credentials: pageRoute({
      ...routes.inbox.credentials,
      element: <InboxPage />,
      layout: INBOX_LAYOUT,
      preload: InboxPage.preload,
    }),
  },
  // The credentials folder holds the files no other page names: the machine login page and
  // Settings name theirs.
  views: ["features/inbox/**", "features/credentials/**"],
} satisfies AppPage<typeof routes.inbox>;
