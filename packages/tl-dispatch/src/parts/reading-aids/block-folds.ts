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
import type { Visit } from "./visit";
import { visitWiring } from "./visit-wiring";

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

const wiring = visitWiring<VisitFolds, BlockFolds>("block folds");

/** The block folds of an aided editor. */
export const blockFoldsOf = (view: EditorView): BlockFolds => wiring.of(view);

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
  const known = wiring.start(documentRef);
  let visit: VisitFolds = known ?? { collapsed: new Set() };
  // Until the visit is known, the reader's choices join it at its attach.
  let joins = known === undefined;
  let shown: BlocksShown = "none";
  const listeners = new Set<() => void>();
  const isFolded = (id: string) => visit.collapsed.has(id);
  const changed = () => redrawFolds(view);
  const folds: BlockFolds = {
    folded: (doc) => new Set(foldingBlocks(doc).flatMap(({ id }) => (isFolded(id) ? [id] : []))),
    open: (blockIds) => {
      for (const id of blockIds) visit.collapsed.delete(id);
    },
    attach: (next) => {
      wiring.attached(documentRef, next);
      if (next === visit) return;
      if (joins) {
        for (const id of visit.collapsed) next.collapsed.add(id);
      }
      visit = next;
      joins = false;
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
  const reset = () => {
    visit = { collapsed: new Set() };
    joins = true;
    changed();
  };
  return { folds, publish, reset };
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
  const { folds, publish, reset } = createBlockFolds(view, documentRef);
  const { key, plugin } = foldsPlugin("reading-aids-block-folds", folds);
  return [wiring.add(view, folds, reset), plugin, headsPlugin(folds, key, publish)];
}
