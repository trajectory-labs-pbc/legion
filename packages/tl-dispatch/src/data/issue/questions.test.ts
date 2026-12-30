import { expect, test } from "bun:test";

import { type OpenAsk, questionsFor } from "./questions";

const ask = (id: string, created_at: string, urgency: OpenAsk["urgency"]) =>
  ({ created_at, id, urgency, waiting_on: "human", waiting_on_person: "ada" }) as OpenAsk;

test("the reader's questions are the most urgent first, then the oldest to the microsecond", () => {
  const asks = [
    ask("later", "2026-12-02T11:00:00.123456Z", "med"),
    ask("half", "2026-12-02T11:00:00.5Z", "med"),
    ask("sooner", "2026-12-02T11:00:00.12Z", "med"),
    ask("first", "2026-12-02T11:00:00Z", "med"),
    ask("urgent", "2026-12-02T12:00:00Z", "high"),
    { ...ask("bo's", "2026-12-01T11:00:00Z", "high"), waiting_on_person: "bo" },
  ];
  expect(questionsFor(asks, "ada").map(({ id }) => id)).toEqual([
    "urgent",
    "first",
    "sooner",
    "later",
    "half",
  ]);
  expect(questionsFor(asks, undefined)).toEqual([]);
});
