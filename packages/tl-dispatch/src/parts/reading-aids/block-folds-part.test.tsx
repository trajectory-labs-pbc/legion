import { afterEach, beforeAll, expect, test } from "bun:test";
import { Plugin } from "@milkdown/kit/prose/state";
import { QueryClient } from "@tanstack/react-query";
import { act, cleanup, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";

import { watchReadMarks } from "@/data/read-marks";
import type { EditorHandle } from "@/upstream/editor/frame";
import { writesOf } from "@/upstream/writes";
import { MemoryNavigationProvider } from "../../../tests/navigation";
import {
  destroyEditors,
  editorIn,
  foldedIdsOf,
  newDocumentRef,
  rootIn,
} from "../../../tests/reading-aids/editor-fixtures";
import { warmMarkdownRenderer } from "../../../tests/upstream";
import { HOST_ATTRIBUTE } from "./aided-editor";
import { blockFoldsOf } from "./block-folds";
import { useBlockFolds } from "./block-folds-part";
import { type PartsEntry, partsSlot } from "./parts-slot";
import { visitOf, visitReadMarks } from "./visit";

beforeAll(async () => {
  await warmMarkdownRenderer();
});

afterEach(async () => {
  cleanup();
  await destroyEditors();
});

const MARKDOWN = [
  ":::requirement{#r1}",
  "**R1.** The requirement.",
  ":::",
  "",
  ":::plan_task{#t1}",
  "**T1.** The task.",
  ":::",
  "",
  "A closing paragraph.",
  "",
].join("\n");

/** An aided editor of the document `documentRef`. */
async function aided(documentRef: string): Promise<EditorHandle> {
  const handle = await editorIn(rootIn(HOST_ATTRIBUTE), documentRef);
  handle.setMarkdown(MARKDOWN);
  return handle;
}

const folded = (handle: EditorHandle) => foldedIdsOf(handle.view);

function entryOf(handle: EditorHandle): PartsEntry {
  const entry = partsSlot.entries().find((each) => each.editor === handle);
  if (entry === undefined) throw new Error("the editor got no aids");
  return entry;
}

const page = ({ children }: { children: ReactNode }) => (
  <MemoryNavigationProvider path="/issues/CORE-7/spec">{children}</MemoryNavigationProvider>
);

/** A page whose person, alice, the visits are kept for, with a document of its own. */
function signedIn() {
  const queryClient = new QueryClient();
  queryClient.setQueryData(["whoami"], { login: "alice" });
  const stop = watchReadMarks(queryClient, visitReadMarks);
  const documentRef = newDocumentRef();
  return {
    artifactId: `the artifact of ${documentRef}`,
    documentRef,
    signOut: () => writesOf(queryClient).signedOut("alice"),
    stop,
  };
}

test("the control reads Collapse all while a block is open, and Expand all once every block is collapsed", async () => {
  const { artifactId, documentRef, stop } = signedIn();
  const handle = await aided(documentRef);
  const entry = entryOf(handle);
  const { result } = renderHook(() => useBlockFolds(entry, artifactId), { wrapper: page });
  expect(result.current.toggleFolds?.label).toBe("Collapse all");
  act(() => result.current.toggleFolds?.run());
  expect(folded(handle)).toEqual(["r1", "t1"]);
  expect(result.current.toggleFolds?.label).toBe("Expand all");
  act(() => blockFoldsOf(handle.view).toggle("t1"));
  expect(result.current.toggleFolds?.label).toBe("Collapse all");
  stop();
});

test("a document with no block to collapse gives no control", async () => {
  const { artifactId, documentRef, stop } = signedIn();
  const handle = await editorIn(rootIn(HOST_ATTRIBUTE), documentRef);
  handle.setMarkdown("A paragraph alone.\n");
  const entry = entryOf(handle);
  const { result } = renderHook(() => useBlockFolds(entry, artifactId), { wrapper: page });
  expect(result.current).toEqual({});
  stop();
});

test("a sign-out takes the person's collapse choices from the open editor", async () => {
  const { artifactId, documentRef, signOut, stop } = signedIn();
  const handle = await aided(documentRef);
  const entry = entryOf(handle);
  renderHook(() => useBlockFolds(entry, artifactId), { wrapper: page });
  expect(folded(handle)).toEqual([]);
  act(() => blockFoldsOf(handle.view).toggle("t1"));
  expect(folded(handle)).toEqual(["t1"]);

  act(signOut);
  expect(folded(handle)).toEqual([]);
  stop();
});

test("a sign-out takes the person's collapse choices from the next editor of a document no editor showed", async () => {
  const { artifactId, documentRef, signOut, stop } = signedIn();
  const first = await aided(documentRef);
  blockFoldsOf(first.view).attach(visitOf(artifactId).blockFolds);
  blockFoldsOf(first.view).toggle("t1");
  await first.destroy();

  signOut();
  expect(folded(await aided(documentRef))).toEqual([]);
  stop();
});

test("a sign-out takes the person's collapse choices from an editor whose document was not known yet", async () => {
  const { artifactId, documentRef, signOut, stop } = signedIn();
  const handle = await aided(documentRef);
  blockFoldsOf(handle.view).toggle("t1");
  expect(folded(handle)).toEqual(["t1"]);

  signOut();
  expect(folded(handle)).toEqual([]);
  blockFoldsOf(handle.view).attach(visitOf(artifactId).blockFolds);
  expect(folded(handle)).toEqual([]);
  stop();
});

/** Gives the editor one more plugin, as upstream's collaboration cursor does after it is made. */
async function reconfigure(handle: EditorHandle): Promise<void> {
  const { view } = handle;
  view.updateState(view.state.reconfigure({ plugins: [...view.state.plugins, new Plugin({})] }));
  await Promise.resolve();
}

test("a sign-out takes the person's collapse choices from an editor whose plugins changed before its document was known", async () => {
  const { documentRef, signOut, stop } = signedIn();
  const handle = await aided(documentRef);
  blockFoldsOf(handle.view).toggle("t1");
  await reconfigure(handle);

  signOut();
  expect(folded(handle)).toEqual([]);
  stop();
});

test("a choice made before the document was known joins the visit after the editor's plugins changed", async () => {
  const { artifactId, documentRef, stop } = signedIn();
  const handle = await aided(documentRef);
  blockFoldsOf(handle.view).toggle("t1");
  await reconfigure(handle);

  blockFoldsOf(handle.view).attach(visitOf(artifactId).blockFolds);
  expect(folded(handle)).toEqual(["t1"]);
  expect(visitOf(artifactId).blockFolds.collapsed.has("t1")).toBe(true);
  stop();
});
