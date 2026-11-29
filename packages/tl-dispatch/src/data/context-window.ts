import { type ContextUsage, contextShare } from "@/upstream/logic/agents";

// Upstream's context ring keeps its threshold and its words private (`ContextRing.tsx`), so they
// are copied here as they are; the share is upstream's own `contextShare`.

/** A share this high is nearly full: the meter turns to the warning colour and says what follows. */
const NEARLY_FULL_PERCENT = 80;

const FILLING_TEXT =
  "When it is nearly full the session drops its oldest turns, so give it less to read, or give the next piece of work to another agent.";
const NEARLY_FULL_TEXT =
  "This window is nearly full. The session drops its oldest turns from here on, so give it less to read, or give the next piece of work to another agent.";

/** Both figures are counts a person reads at a glance: 68000 is `68,000`. */
const count = new Intl.NumberFormat("en-US");

/** How full the session's context window is, as the meter draws it. */
export interface ContextWindow {
  /** The whole percent of the window in use. */
  readonly share: number;
  /** The tokens and the window, as a person reads them: `68,000 of 200,000 tokens`. */
  readonly figures: string;
  /** From 80 percent the window is nearly full. */
  readonly near: boolean;
  /** What a filling window, or a nearly full one, means for the next piece of work. */
  readonly advice: string;
}

/** The session's newest figures as the meter draws them; none for a session that published none,
 *  or whose figures make no share, since a meter at 0 would report a figure it never gave. */
export function contextWindow(usage: ContextUsage | undefined): ContextWindow | undefined {
  const share = contextShare(usage);
  if (usage === undefined || share === undefined) return undefined;
  const near = share >= NEARLY_FULL_PERCENT;
  return {
    share,
    figures: `${count.format(usage.tokens)} of ${count.format(usage.contextWindow)} tokens`,
    near,
    advice: near ? NEARLY_FULL_TEXT : FILLING_TEXT,
  };
}
