import { Outline, type OutlineItem } from "@legion/ui/blocks/outline";
import { RecordHeader } from "@legion/ui/blocks/record-header";
import { RecordView } from "@legion/ui/blocks/record-view";
import { recordOutlineClass } from "@legion/ui/lib/record-frame";
import { cn } from "@legion/ui/lib/utils";
import { PencilIcon } from "lucide-react";
import {
  type ReactNode,
  type RefObject,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { defineActions } from "@/commands/actions";
import { appCatalog } from "@/commands/app-catalog";
import { commandStore } from "@/commands/command-store";
import { HotkeyTooltip } from "@/commands/hotkey-tooltip";
import { useCommand } from "@/commands/use-command";
import { useRegisterCommands } from "@/commands/use-register-commands";
import { type Ask, type DisplayTree, treeSections, useDocumentRead } from "@/data/document-read";
import { RecordSkeleton } from "@/loading/page-skeleton";
import { useAddressHash, usePageNavigate } from "@/navigation/hooks";
import { routes } from "@/navigation/routes";
import { Markdown } from "@/parts/markdown";
import { PageFailure } from "@/parts/read-view";
import { DocumentBreadcrumb, RecordCopies, recordHref } from "@/parts/refs";
import { HeaderButton } from "@/parts/view-header";

import { DocumentAsk, DocumentAsks } from "./ask";
import {
  ContentsMenu,
  OUTLINE_LEAST,
  outlineItems,
  paintedHeadings,
  sameItems,
  scrollToHeading,
  useHeadingInView,
} from "./outline";
import { sectionOf, withoutTitle } from "./sections";

const useReadActions = defineActions(appCatalog, "document-read", (edit: () => void) => ({
  edit: { run: edit },
}));

function OpenAsks({ asks }: { asks: readonly Ask[] }): ReactNode {
  return asks.map((ask) => <DocumentAsk ask={ask} key={ask.id} />);
}

/** The document's headings at its right where the record keeps the text at least 640 px beside them,
 *  the section in view marked; a click scrolls to its heading. A document with fewer headings
 *  keeps the column, empty, so its title stays where the skeleton drew it (IV2). */
function OutlineColumn({
  article,
  headings,
  onPick,
}: {
  article: RefObject<HTMLElement | null>;
  headings: readonly OutlineItem[];
  onPick: (id: string) => void;
}): ReactNode {
  const current = useHeadingInView(article, headings);
  if (headings.length < OUTLINE_LEAST) {
    return <div aria-hidden className={recordOutlineClass} />;
  }
  return (
    <Outline
      className={cn(recordOutlineClass, "sticky top-6 self-start")}
      current={current}
      items={headings}
      onPick={onPick}
    />
  );
}

/**
 * A project document's read view: its Markdown at the reading size, less an opening heading that
 * repeats the title, each open ask after the
 * section it quotes (or at the top when it quotes none), and, once it has three headings, an
 * outline of them at the right where it fits beside the text, and a Contents menu where it does
 * not. An address that names a
 * heading (`#id`) opens at it, and a pick names its heading in the address. Edit opens upstream's
 * live editor on the same address.
 */
/** Edit, a header control: its words from 768 px, and on a phone its pencil, so the way back
 *  keeps its words. It runs the command its key runs, and shows while that command is on. */
function EditButton(): ReactNode {
  const edit = useCommand("document-read.edit");
  if (edit === undefined || !edit.enabled) return null;
  return (
    <HotkeyTooltip commandId="document-read.edit" label={edit.label}>
      <HeaderButton
        icon={PencilIcon}
        label={edit.label}
        onClick={() => commandStore.run("document-read.edit")}
      />
    </HotkeyTooltip>
  );
}

/**
 * The document's text less its title, and its bodies. Each section is its own body, cut from the
 * tree the server read the whole text into, so a footnote or a link defined in another section
 * keeps its reading. A text with no tree, from a server of the build before, is one body, so
 * every definition in it serves all of it.
 */
function bodiesOf(markdown: string, name: string, tree: DisplayTree | undefined) {
  const text = withoutTitle(markdown, name);
  const sections =
    tree === undefined
      ? [{ heading: undefined, markdown: text, tree: undefined }]
      : treeSections(tree, name).map((section) => ({
          heading: section.heading,
          markdown: section.words,
          tree: section.tree,
        }));
  return { text, sections };
}

export function DocumentReadView({ project, slug }: { project: string; slug: string }) {
  const read = useDocumentRead(project, slug);
  const navigate = usePageNavigate();
  const article = useRef<HTMLElement>(null);
  const [headings, setHeadings] = useState<readonly OutlineItem[]>([]);
  // A section's text paints while the page commits, before the article's ref is set, so the
  // headings are read once the commit is done.
  const painted = useCallback(() => {
    queueMicrotask(() => {
      if (article.current === null) return;
      const found = outlineItems(paintedHeadings(article.current));
      setHeadings((before) => (sameItems(before, found) ? before : found));
    });
  }, []);
  const [hash, replaceHash] = useAddressHash();
  const scrolledTo = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (hash === "" || scrolledTo.current === hash) return;
    if (headings.some((heading) => heading.id === hash)) {
      scrolledTo.current = hash;
      scrollToHeading(article.current, hash);
    }
  }, [hash, headings]);
  const pick = (id: string) => {
    scrolledTo.current = id;
    if (scrollToHeading(article.current, id)) replaceHash(id);
  };
  const ready = read.state === "ready" ? read.data : undefined;
  // A new tree repaints its body, so the cut is kept while the text is the same.
  const { text, sections } = useMemo(
    () => bodiesOf(ready?.markdown ?? "", ready?.name ?? "", ready?.tree),
    [ready?.markdown, ready?.name, ready?.tree]
  );
  useRegisterCommands(
    appCatalog,
    "document-read",
    useReadActions(() =>
      navigate(routes.document.document, {
        params: { key: project, slug },
        search: { mode: "edit" },
      })
    )
  );

  if (read.state === "loading") return <RecordSkeleton label="Loading document" side="outline" />;
  const breadcrumb = (
    <DocumentBreadcrumb
      name={read.state === "ready" ? read.data.name : undefined}
      project={project}
      slug={slug}
    />
  );
  if (read.state === "error") {
    return (
      <RecordView header={<RecordHeader breadcrumb={breadcrumb} />}>
        <PageFailure fault={read} noun="this document" one />
      </RecordView>
    );
  }

  const { id, tree } = read.data;
  const source = { kind: "artifact", id, issue: undefined } as const;
  const placed = read.data.asks.map((ask) => ({
    ask,
    at: tree === undefined ? -1 : sectionOf(sections, ask.anchor?.quote),
  }));
  const asksAt = (index: number) =>
    placed.filter((entry) => entry.at === index).map((entry) => entry.ask);

  return (
    <section className="flex min-h-0 flex-1 flex-col" data-testid="document-read-view">
      <RecordView
        aside={<OutlineColumn article={article} headings={headings} onPick={pick} />}
        header={
          <RecordHeader
            breadcrumb={breadcrumb}
            end={
              <>
                <RecordCopies
                  link={recordHref.document(project, slug)}
                  reference={{ kind: "document", project, slug }}
                />
                {headings.length < OUTLINE_LEAST ? null : (
                  <ContentsMenu headings={headings} onPick={pick} />
                )}
                <EditButton />
              </>
            }
          />
        }
        title={read.data.name}
      >
        <DocumentAsks>
          {/* Each section is its own body, whose heading meets its top edge: the sections are
              24 px apart, the space a heading takes in the text (GP4), in block flow so an
              ask's own margin meets it rather than adds to it. */}
          <article className="space-y-6" ref={article}>
            <OpenAsks asks={asksAt(-1)} />
            {sections.map((section, index) => (
              // The sections come from the text, in its order, and have no other identity.
              <div data-section key={index}>
                <Markdown
                  markdown={section.markdown}
                  onPainted={painted}
                  referenceText={text}
                  size="reading"
                  source={source}
                  tree={section.tree}
                />
                <OpenAsks asks={asksAt(index)} />
              </div>
            ))}
          </article>
        </DocumentAsks>
      </RecordView>
    </section>
  );
}
