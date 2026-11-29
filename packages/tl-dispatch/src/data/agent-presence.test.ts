import { describe, expect, test } from "bun:test";

import { upstreamLiveView } from "../../tests/upstream";
import {
  headerWord,
  LEFT_LIST_TEXT,
  LEFT_LIST_WORDS,
  livePresence,
  MISSED_HEARTBEATS_TEXT,
  NOT_ANSWERING_EMPTY_TEXT,
  NOT_ANSWERING_NOTICE,
  NOTHING_YET_TEXT,
  PRESENCE,
  silenceTexts,
} from "./agent-presence";

describe("a live view's presence and silence", () => {
  test("every text is upstream's own", () => {
    expect({
      LEFT_LIST_TEXT,
      LEFT_LIST_WORDS,
      MISSED_HEARTBEATS_TEXT,
      NOT_ANSWERING_EMPTY_TEXT,
      NOT_ANSWERING_NOTICE,
      NOTHING_YET_TEXT,
    }).toEqual({
      LEFT_LIST_TEXT: upstreamLiveView.LEFT_LIST_TEXT,
      LEFT_LIST_WORDS: upstreamLiveView.LEFT_LIST_WORDS,
      MISSED_HEARTBEATS_TEXT: upstreamLiveView.MISSED_HEARTBEATS_TEXT,
      NOT_ANSWERING_EMPTY_TEXT: upstreamLiveView.NOT_ANSWERING_EMPTY_TEXT,
      NOT_ANSWERING_NOTICE: upstreamLiveView.NOT_ANSWERING_NOTICE,
      NOTHING_YET_TEXT: upstreamLiveView.NOTHING_YET_TEXT,
    });
  });

  test("LV-4 each connection state has its words and a title naming the connection", () => {
    expect(PRESENCE.connecting.label).toBe("Connecting to the session");
    expect(PRESENCE.live.title).toBe("Connection to the session's conversation: Live");
    expect(PRESENCE.unavailable.label).toBe("This session's conversation is unavailable");
  });

  test("LV-5 a session the list no longer holds reads so over a connection that stands", () => {
    expect(livePresence("live", "gone")).toBe("not-listed");
    expect(livePresence("connecting", "gone")).toBe("not-listed");
    expect(PRESENCE["not-listed"]).toMatchObject({
      label: "Not in the session list",
      title: LEFT_LIST_WORDS,
    });
    // The view's own connection outranks it.
    expect(livePresence("reconnecting", "gone")).toBe("reconnecting");
    expect(livePresence("not-answering", "gone")).toBe("not-answering");
  });

  test("LV-4 the bar says nothing of a live connection, and otherwise a word titled with the run state", () => {
    expect(headerWord("running", "live")).toBeUndefined();
    expect(headerWord("unresponsive", undefined)).toBeUndefined();
    expect(headerWord("running", "connecting")).toEqual({
      word: "Connecting…",
      title: "Running. Connection to the session's conversation: Connecting to the session",
    });
    expect(headerWord("unknown", "reconnecting")?.word).toBe("Reconnecting…");
    for (const presence of ["not-answering", "unavailable", "not-listed"] as const) {
      expect(headerWord("running", presence)?.word).toBe("Offline");
    }
    expect(headerWord("not-running", "not-listed")?.title).toBe(`Not running. ${LEFT_LIST_WORDS}`);
  });

  test("LV-6 a session the list holds as unresponsive never reads Live", () => {
    expect(livePresence("live", "unresponsive")).toBeUndefined();
    expect(livePresence("live", undefined)).toBe("live");
  });

  test("LV-12 the empty slot says the relay's word, the list's, or both, relay first", () => {
    expect(silenceTexts(false, undefined)).toBeUndefined();
    expect(silenceTexts(true, undefined)?.empty).toBe(NOT_ANSWERING_EMPTY_TEXT);
    expect(silenceTexts(false, "unresponsive")?.empty).toBe(MISSED_HEARTBEATS_TEXT);
    expect(silenceTexts(true, "gone")?.empty).toBe(`${NOT_ANSWERING_EMPTY_TEXT} ${LEFT_LIST_TEXT}`);
  });

  test("LV-13 the line above the turns says what Dispatch keeps shows while the relay hears nobody", () => {
    expect(silenceTexts(true, undefined)?.notice).toBe(NOT_ANSWERING_NOTICE);
    expect(silenceTexts(true, "unresponsive")?.notice).toBe(
      `${NOT_ANSWERING_NOTICE} ${MISSED_HEARTBEATS_TEXT}`
    );
    expect(silenceTexts(false, "gone")?.notice).toBe(LEFT_LIST_TEXT);
  });
});
