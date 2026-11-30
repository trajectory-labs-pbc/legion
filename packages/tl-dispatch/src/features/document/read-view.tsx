import { RecordHeader } from "@legion/ui/blocks/record-header";
import { RecordView } from "@legion/ui/blocks/record-view";
import { Button } from "@legion/ui/components/button";
import { Text } from "@legion/ui/components/text";
import { recordOutlineClass } from "@legion/ui/lib/record-frame";
import { cn } from "@legion/ui/lib/utils";
import { PencilIcon } from "lucide-react";
import { type ReactNode, useRef } from "react";

import { defineActions } from "@/commands/actions";
import { appCatalog } from "@/commands/app-catalog";
import { commandStore } from "@/commands/command-store";
import { HotkeyTooltip } from "@/commands/hotkey-tooltip";
import { useCommand } from "@/commands/use-command";
import { useRegisterCommands } from "@/commands/use-register-commands";
import { type Ask, treeSections, useDocumentRead } from "@/data/document-read";
import { RecordSkeleton } from "@/loading/page-skeleton";
import { usePageNavigate } from "@/navigation/hooks";
import { routes } from "@/navigation/routes";
import { Markdown } from "@/parts/markdown";
import { PageFailure } from "@/parts/read-view";
import { DocumentBreadcrumb, RecordCopies, recordHref } from "@/parts/refs";
import { HeaderButton } from "@/parts/view-header";

import { DocumentAsk, DocumentAsks } from "./ask";
import { documentSections, sectionOf, withoutTitle } from "./sections";

const useReadActions = defineActions(appCatalog, "document-read", (edit: () => void) => ({
  edit: { run: edit },
}));

function OpenAsks({ asks }: { asks: readonly Ask[] }): ReactNode {
  return asks.map((ask) => <DocumentAsk ask={ask} key={ask.id} />);
}

/** The document's headings at its right from 1280 px; a click scrolls to the section. A document
 *  with no headings keeps the column, empty, so its title stays where the skeleton drew it (IV2). */
function Outline({
  sections,
  onPick,
}: {
  sections: readonly { readonly heading: string | undefined }[];
  onPick: (index: number) => void;
}): ReactNode {
  const headed = sections.flatMap((section, index) =>
    section.heading === undefined ? [] : [{ heading: section.heading, index }]
  );
  if (headed.length === 0) {
    return <div aria-hidden className={cn(recordOutlineClass, "hidden xl:block")} />;
  }
  return (
    <nav
      aria-label="Outline"
      className={cn(recordOutlineClass, "sticky top-6 hidden flex-col gap-1 self-start xl:flex")}
    >
      <Text className="px-2 pb-1" size="caption" tone="muted" weight="medium">
        On this page
      </Text>
      {headed.map(({ heading, index }) => (
        <Button
          className="justify-start truncate"
          key={index}
          onClick={() => onPick(index)}
          size="sm"
          variant="ghost"
        >
          {heading}
        </Button>
      ))}
    </nav>
  );
}

/**
 * A project document's read view: its Markdown at the reading size, less an opening heading that
 * repeats the title, each open ask after the
 * section it quotes (or at the top when it quotes none), and an outline of its sections at the
 * right from 1280 px. Edit opens upstream's live editor on the same address.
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

export function DocumentReadView({ project, slug }: { project: string; slug: string }) {
  const read = useDocumentRead(project, slug);
  const navigate = usePageNavigate();
  const sectionElements = useRef(new Map<number, HTMLElement>());
  const article = useRef<HTMLElement>(null);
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

  const { id, markdown, name, tree } = read.data;
  const text = withoutTitle(markdown, name);
  const source = { kind: "artifact", id, issue: undefined } as const;
  // Each section is its own body, cut from the tree the server read the whole text into, so a
  // footnote or a link defined in another section keeps its reading. A text with no tree, from a
  // server of the build before, is one body, so every definition in it serves all of it.
  const sections =
    tree === undefined
      ? [{ heading: undefined, markdown: text, tree: undefined }]
      : treeSections(tree, name).map((section) => ({
          heading: section.heading,
          markdown: section.words,
          tree: section.tree,
        }));
  const headings = tree === undefined ? documentSections(text) : sections;
  const placed = read.data.asks.map((ask) => ({
    ask,
    at: tree === undefined ? -1 : sectionOf(sections, ask.anchor?.quote),
  }));
  const pick = (index: number) => {
    if (tree !== undefined) {
      sectionElements.current.get(index)?.scrollIntoView({ block: "start" });
      return;
    }
    const heading = headings.at(index)?.heading;
    const found = [...(article.current?.querySelectorAll("h2") ?? [])].find(
      (element) => element.textContent?.trim() === heading
    );
    found?.scrollIntoView({ block: "start" });
  };
  const asksAt = (index: number) =>
    placed.filter((entry) => entry.at === index).map((entry) => entry.ask);

  return (
    <section className="flex min-h-0 flex-1 flex-col" data-testid="document-read-view">
      <RecordView
        aside={<Outline onPick={pick} sections={headings} />}
        header={
          <RecordHeader
            breadcrumb={breadcrumb}
            end={
              <>
                <RecordCopies
                  link={recordHref.document(project, slug)}
                  reference={{ kind: "document", project, slug }}
                />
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
              <div
                className="scroll-mt-6"
                // The sections come from the text, in its order, and have no other identity.
                key={index}
                ref={(element) => {
                  if (element === null) sectionElements.current.delete(index);
                  else sectionElements.current.set(index, element);
                }}
              >
                <Markdown
                  markdown={section.markdown}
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
