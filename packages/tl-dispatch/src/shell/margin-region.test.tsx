import { afterEach, expect, test } from "bun:test";

import { KeymapProvider, MarginProvider } from "@/upstream/shell";
import { renderApp } from "../../tests/app";
import { answerReads, json, waitFor } from "../../tests/network";
import { setWidth } from "../../tests/viewport";
import { signedInClient } from "../../tests/writes";
import { MarginRegion } from "./margin-region";

const mounted: { unmount(): void }[] = [];
afterEach(() => {
  for (const view of mounted.splice(0)) view.unmount();
});

const preferences = {
  marginHidden: false,
  marginWidth: 384,
  setMarginHidden: () => {},
  setMarginWidth: () => {},
};

test("MRG-21 the margin draws nothing in its place until its code arrives", async () => {
  answerReads(["/api/v1/inbox"], () => json([]));
  setWidth(1440);
  mounted.push(
    renderApp(
      <KeymapProvider>
        <MarginProvider>
          <MarginRegion hasMargin pathname="/settings" preferences={preferences} />
        </MarginProvider>
      </KeymapProvider>,
      { path: "/settings", client: signedInClient() }
    )
  );
  const column = () => document.querySelector('[data-testid="desktop-margin-shell"]');
  // The first frame, before the margin's chunk is in: nothing, not a skeleton.
  expect(column()).toBeNull();
  expect(document.body.textContent).toBe("");
  await waitFor(() => column() !== null);
});
