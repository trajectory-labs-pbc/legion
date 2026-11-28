import { afterEach, describe, expect, test } from "bun:test";
import { screen } from "@testing-library/react";

import { renderApp } from "../../../tests/app";
import { ANSWERED_ASK, INBOX_READS, inboxReads } from "../../../tests/inbox";
import { answerReads } from "../../../tests/network";
import { signedInClient } from "../../../tests/writes";
import { AnswersPage } from "./answers-page";

const mounted: { unmount(): void }[] = [];
afterEach(() => {
  for (const view of mounted.splice(0)) view.unmount();
});

describe("Answered by you", () => {
  test("lists each answer as a row that links to its ask, with what the reader said", async () => {
    answerReads(INBOX_READS, inboxReads({ answers: () => [ANSWERED_ASK] }));
    mounted.push(renderApp(<AnswersPage />, { client: signedInClient() }));
    const row = await screen.findByRole("link", { name: /Which release path\?/ });
    expect(row.getAttribute("href")).toBe(`/issues/CORE-1/asks/${ANSWERED_ASK.ask_id}`);
    expect(row.textContent).toContain("Answered: Ship · Go now.");
    // The header counts the rows the view lists, once they are read (FR3).
    expect(document.querySelector('[data-slot="count"]')?.textContent).toBe("1");
    expect(screen.getByRole("link", { name: "Answered" }).getAttribute("aria-current")).toBe(
      "page"
    );
  });

  test("with no answers, says so", async () => {
    answerReads(INBOX_READS, inboxReads());
    mounted.push(renderApp(<AnswersPage />, { client: signedInClient() }));
    expect(await screen.findByText("Nothing answered yet")).toBeDefined();
  });
});
