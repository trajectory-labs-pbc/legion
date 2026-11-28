// The block folds: each requirement, check and plan task starts open and collapses to its head.

import type { Node } from "@milkdown/kit/prose/model";
import { Plugin, PluginKey } from "@milkdown/kit/prose/state";
import { Decoration, DecorationSet, type EditorView } from "@milkdown/kit/prose/view";
import { blockIdOf } from "@/upstream/editor/engine";

import { FOLDING_TYPES, foldHead, HEADED_CLASS, kindOf, startOf, syncHeads } from "./fold-head";
import {
  type Folds,
  type FoldsKey,
  foldedNow,
  foldsPlugin,
  redrawFolds,
  setFoldQuery,
} from "./folds";
import { onForget, type Visit } from "./visit";

type VisitFolds = Visit["blockFolds"];

/** Whether the document has a block that collapses, and if so whether one of them is open. */
export type BlocksShown = "none" | "open" | "collapsed";

/** The reader's collapsed blocks of one editor, kept in the document's visit once it is known. */
export interface BlockFolds extends Folds {
  /** Takes the visit's choices, so a new editor of the document keeps them. */
  attach(visit: VisitFolds): void;
  /** Opens each collapsed block that holds the page's `?q=` term, once for each new term. */
  query(term: string | undefined): void;
  toggle(blockId: string): void;
  /** Collapses every block while one is open, else expands every block. */
  toggleAll(): void;
  shown(): BlocksShown;
  subscribe(listener: () => void): () => void;
}

const byView = new WeakMap<EditorView, BlockFolds>();

/** Each document's last attached visit folds, which a new editor of it starts from. */
const byDocument = new Map<string, VisitFolds>();

/** The editors whose document is not known yet, each with the reset of its own choices. */
const unattached = new Map<EditorView, () => void>();

onForget(() => {
  byDocument.clear();
  for (const reset of unattached.values()) reset();
});

/** The block folds of an aided editor. */
export function blockFoldsOf(view: EditorView): BlockFolds {
  const folds = byView.get(view);
  if (folds === undefined) throw new Error("the editor has no block folds");
  return folds;
}

interface FoldingBlock {
  readonly id: string;
  readonly node: Node;
  readonly pos: number;
}

/** The foldable blocks of `doc`, in document order. */
function foldingBlocks(doc: Node): FoldingBlock[] {
  const blocks: FoldingBlock[] = [];
  doc.descendants((node, pos) => {
    const id = blockIdOf(node);
    if (id !== null && FOLDING_TYPES.has(node.type.name)) blocks.push({ id, node, pos });
    return !node.isTextblock;
  });
  return blocks;
}

function createBlockFolds(view: EditorView, documentRef: string) {
  let visit: VisitFolds = byDocument.get(documentRef) ?? { collapsed: new Set() };
  let shown: BlocksShown = "none";
  const listeners = new Set<() => void>();
  const isFolded = (id: string) => visit.collapsed.has(id);
  const changed = () => redrawFolds(view);
  if (!byDocument.has(documentRef)) {
    unattached.set(view, () => {
      visit = { collapsed: new Set() };
      changed();
    });
  }
  const folds: BlockFolds = {
    folded: (doc) => new Set(foldingBlocks(doc).flatMap(({ id }) => (isFolded(id) ? [id] : []))),
    open: (blockIds) => {
      for (const id of blockIds) visit.collapsed.delete(id);
    },
    attach: (next) => {
      byDocument.set(documentRef, next);
      if (next === visit) return;
      // What was chosen before the visit was known joins it; a forgotten visit's does not.
      if (unattached.has(view)) {
        for (const id of visit.collapsed) next.collapsed.add(id);
      }
      visit = next;
      unattached.delete(view);
      changed();
    },
    query: (term) => {
      if (term === visit.term) return;
      visit.term = term;
      if (term !== undefined) setFoldQuery(view, term);
    },
    toggle: (id) => {
      if (!visit.collapsed.delete(id)) visit.collapsed.add(id);
      changed();
    },
    toggleAll: () => {
      const ids = foldingBlocks(view.state.doc).map(({ id }) => id);
      if (ids.every(isFolded)) for (const id of ids) visit.collapsed.delete(id);
      else for (const id of ids) visit.collapsed.add(id);
      changed();
    },
    shown: () => shown,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
  const publish = (next: BlocksShown) => {
    if (next === shown) return;
    shown = next;
    for (const listener of listeners) listener();
  };
  return { folds, publish };
}

/** A head widget before each block that collapses, keyed by id and kind, so an edit keeps it. */
function drawHeads(doc: Node, foldsKey: FoldsKey, toggle: (id: string) => void): DecorationSet {
  const heads = foldingBlocks(doc).flatMap(({ id, node, pos }) => [
    Decoration.widget(
      pos,
      (view) => foldHead(node, id, foldedNow(foldsKey, view.state).has(id), toggle),
      { ignoreSelection: true, key: `fold-head:${id}:${kindOf(node)}`, stopEvent: () => true }
    ),
    // The head names the block's kind, so upstream's own name of it does not show.
    Decoration.node(pos, pos + node.nodeSize, { class: HEADED_CLASS }),
  ]);
  return DecorationSet.create(doc, heads);
}

/** The heads, which show whether each block is open and the start of its text. */
function headsPlugin(folds: BlockFolds, foldsKey: FoldsKey, publish: (next: BlocksShown) => void) {
  const key = new PluginKey<DecorationSet>("reading-aids-fold-heads");
  const sync = (view: EditorView) => {
    const blocks = foldingBlocks(view.state.doc);
    const starts = new Map(blocks.map(({ id, node }) => [id, startOf(node)]));
    const folded = foldedNow(foldsKey, view.state);
    syncHeads(view.dom, folded, starts);
    if (blocks.length === 0) publish("none");
    else publish(blocks.every(({ id }) => folded.has(id)) ? "collapsed" : "open");
  };
  return new Plugin<DecorationSet>({
    key,
    state: {
      init: (_config, state) => drawHeads(state.doc, foldsKey, folds.toggle),
      apply: (transaction, set) =>
        transaction.docChanged ? drawHeads(transaction.doc, foldsKey, folds.toggle) : set,
    },
    props: { decorations: (state) => key.getState(state) },
    view: (view) => {
      sync(view);
      return {
        // Each new set of plugins destroys this view, so the drop waits for the editor's end.
        destroy: () =>
          queueMicrotask(() => {
            if (view.isDestroyed || key.get(view.state) === undefined) unattached.delete(view);
          }),
        update: (next, previous) => {
          const changed =
            key.getState(next.state) !== key.getState(previous) ||
            foldsKey.getState(next.state) !== foldsKey.getState(previous);
          if (changed) sync(next);
        },
      };
    },
  });
}

/** The block folds' plugins for `view`, whose folds `blockFoldsOf` then gives. */
export function blockFoldsPlugins(view: EditorView, documentRef: string): Plugin[] {
  const { folds, publish } = createBlockFolds(view, documentRef);
  byView.set(view, folds);
  const { key, plugin } = foldsPlugin("reading-aids-block-folds", folds);
  return [plugin, headsPlugin(folds, key, publish)];
}
