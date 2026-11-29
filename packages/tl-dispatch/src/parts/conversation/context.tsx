import { Button } from "@legion/ui/components/button";
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@legion/ui/components/hover-card";
import { Text } from "@legion/ui/components/text";
import { cn } from "cn";
import type { ReactNode } from "react";

/** A share this high is nearly full: the ring turns to the danger colour and the panel says
 *  what follows. Upstream's mark (`ContextRing`). */
const NEARLY_FULL_PERCENT = 80;

/** The ring's geometry: a 16 px box, so a 6 px radius leaves room for the 2.5 px stroke. */
const RADIUS = 6;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
/** The same circle as a path from twelve o'clock, clockwise, so the filled share starts at the top
 *  with no transform. */
const FROM_TWELVE = `M8 ${8 - RADIUS}a${RADIUS} ${RADIUS} 0 1 1 0 ${2 * RADIUS}a${RADIUS} ${RADIUS} 0 1 1 0 ${-2 * RADIUS}`;

const count = new Intl.NumberFormat("en-US");

/** Upstream's words for a window that is filling and one that is nearly full. The panel holds no
 *  control: compacting the session from here would drive the agent. */
const FILLING_TEXT =
  "When it is nearly full the session drops its oldest turns, so give it less to read, or give the next piece of work to another agent.";
const NEARLY_FULL_TEXT =
  "This window is nearly full. The session drops its oldest turns from here on, so give it less to read, or give the next piece of work to another agent.";

/**
 * How much of its context window a session fills, in shadcn's Context shape: a ring with the
 * share as the trigger, and a hover card with the tokens, the window, a bar and what a nearly
 * full window means. The card opens on hover and on focus, and Escape closes it.
 */
export function Context({
  tokens,
  contextWindow,
  share,
}: {
  tokens: number;
  contextWindow: number;
  /** The whole percent of the window in use. */
  share: number;
}): ReactNode {
  const near = share >= NEARLY_FULL_PERCENT;
  const figures = `${count.format(tokens)} of ${count.format(contextWindow)} tokens`;
  return (
    <HoverCard>
      <HoverCardTrigger
        closeDelay={100}
        delay={10}
        render={
          <Button
            aria-label={`Context window, ${share} percent used`}
            className="tabular-nums"
            data-near={near ? "" : undefined}
            data-testid="session-context-ring"
            size="sm"
            variant="ghost"
          />
        }
      >
        <svg aria-hidden="true" fill="none" viewBox="0 0 16 16">
          <circle
            cx="8"
            cy="8"
            r={RADIUS}
            stroke="currentColor"
            strokeOpacity="0.25"
            strokeWidth="2.5"
          />
          <path
            className={near ? "stroke-danger" : undefined}
            d={FROM_TWELVE}
            stroke="currentColor"
            strokeDasharray={`${((CIRCUMFERENCE * share) / 100).toFixed(2)} ${CIRCUMFERENCE.toFixed(2)}`}
            strokeLinecap="round"
            strokeWidth="2.5"
          />
        </svg>
        <Text tone={near ? "danger" : undefined}>{share}%</Text>
      </HoverCardTrigger>
      <HoverCardContent className="flex flex-col gap-3" data-testid="session-context-panel">
        <div className="flex items-center justify-between gap-3">
          <Text weight="medium">Context window</Text>
          <Text className="tabular-nums" size="caption" tone="muted">
            {figures}
          </Text>
        </div>
        <span
          aria-label="Context used"
          aria-valuemax={100}
          aria-valuemin={0}
          aria-valuenow={share}
          className="flex h-1.5 w-full overflow-hidden bg-track"
          role="progressbar"
        >
          <span
            className={cn("block", near ? "bg-danger" : "bg-foreground")}
            style={{ width: `${share}%` }}
          />
        </span>
        <Text render={<p />} size="caption" tone="muted">
          {near ? NEARLY_FULL_TEXT : FILLING_TEXT}
        </Text>
      </HoverCardContent>
    </HoverCard>
  );
}
