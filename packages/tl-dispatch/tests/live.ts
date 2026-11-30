import { expect } from "bun:test";
import type { QueryClient } from "@tanstack/react-query";
import { waitFor } from "@testing-library/react";

import type { DeliveryFreshness } from "@/data/delivery";
import type { DispatchEvent } from "@/upstream/contract";
import { liveSocketFor } from "@/upstream/live";
import { settle } from "./react";
import { errorFrame, installFakeLiveSockets, snapshotFrame } from "./upstream";

/**
 * Stands in for Dispatch's live socket from now until `stop`: `send` delivers an event on the
 * feed of the page drawn with `client`, opening that feed with nothing to replay the first time.
 */
export function fakeLive(client: QueryClient): {
  send(event: DispatchEvent): void;
  stop(): void;
} {
  const sockets = installFakeLiveSockets();
  let feed: string | undefined;
  return {
    send(event) {
      const socket = sockets.latest();
      settle(() => {
        if (feed === undefined) {
          socket.open();
          feed = socket.subscribed("events").sub;
          socket.receive({ type: "events_start", sub: feed, since: "0", replay_complete: true });
        }
        socket.receive({ type: "event", sub: feed, id: String(event.id), event });
      });
    },
    stop() {
      liveSocketFor(client).close();
      sockets.restore();
    },
  };
}

/**
 * Stands in for Dispatch's live socket from now until `stop`, for a delivery page drawn with
 * `client`: `subscription` opens the page's socket and gives its newest subscription of a view's
 * kind, which `refuse` and `answer` then answer as Dispatch would.
 */
export function fakeDeliveryLive(client: QueryClient): {
  subscription(kind: "timeline" | "pipeline"): Promise<string>;
  /** The filters of the page's newest timeline subscription, as the query string Dispatch reads. */
  timelineQuery(): string;
  /** The instant the page's newest Pipeline subscription pins, if any. */
  pipelineAt(): string | undefined;
  refuse(sub: string, code: string, message: string): void;
  answer(sub: string, body: Parameters<typeof snapshotFrame>[1]): void;
  /** Dispatch's freshness verdict, as it sends one to every subscriber when it changes. */
  verdict(freshness: DeliveryFreshness, stale: readonly string[]): void;
  /** The network ends the page's socket; the page reconnects on its own clock. */
  drop(): void;
  stop(): void;
} {
  const sockets = installFakeLiveSockets();
  return {
    async subscription(kind) {
      await waitFor(() => expect(sockets.sockets.length).toBeGreaterThan(0));
      const socket = sockets.latest();
      if (socket.readyState === 0) settle(() => socket.open());
      return (await waitFor(() => socket.subscribed(kind))).sub;
    },
    timelineQuery() {
      const { view } = sockets.latest().subscribed("timeline");
      return "query" in view ? view.query : "";
    },
    pipelineAt() {
      const { view } = sockets.latest().subscribed("pipeline");
      return "at" in view ? view.at : undefined;
    },
    refuse(sub, code, message) {
      settle(() => sockets.latest().receive(errorFrame(sub, code, message)));
    },
    answer(sub, body) {
      settle(() => sockets.latest().receive(snapshotFrame(sub, body)));
    },
    verdict(freshness, stale) {
      settle(() => sockets.latest().receive({ type: "freshness", freshness, stale: [...stale] }));
    },
    drop() {
      settle(() => sockets.latest().drop());
    },
    stop() {
      // The page's freshness line reads the socket's state, so closing it draws.
      settle(() => liveSocketFor(client).close());
      sockets.restore();
    },
  };
}
