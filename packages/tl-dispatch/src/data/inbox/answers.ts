import { useInfiniteQuery } from "@tanstack/react-query";

import { api } from "@/upstream/api";
import type { MyAnswerRow } from "@/upstream/contract";
import { nextOffsetPage } from "@/upstream/queries";
import type { Read } from "../read";

const PAGE_SIZE = 50;

/** Where an answered ask lives: its issue, or its project document. */
export type AnsweredOwner =
  | { issue: string; title: string }
  | { project: string; slug: string; name: string };

/** One of the reader's answers or replies, as the Answered by you list draws it. */
export interface AnsweredRow {
  id: string;
  askId: string;
  kind: "answer" | "reply";
  at: Date;
  /** A newer answer replaced this one. */
  replaced: boolean;
  owner: AnsweredOwner | undefined;
  question: string;
  /** What the reader said: the options picked and the note, or the reply. */
  said: string;
}

const firstLine = (text: string) =>
  text
    .split("\n")
    .map((line) => line.trim())
    .find((line) => line !== "") ?? "";

function ownerOf({ owner }: MyAnswerRow): AnsweredOwner | undefined {
  if (owner.issue !== undefined) return { issue: owner.issue.key, title: owner.issue.title };
  return owner.document;
}

function answeredRow(row: MyAnswerRow): AnsweredRow {
  const reply = row.kind === "reply" ? row.reply : undefined;
  const said =
    reply === undefined
      ? [(row.answer?.selected ?? []).join(", "), firstLine(row.answer?.text ?? "")]
          .filter((part) => part !== "")
          .join(" · ")
      : firstLine(reply.body);
  return {
    id: reply === undefined ? `answer:${row.ask_id}:${row.at}` : `reply:${reply.id}`,
    askId: row.ask_id,
    kind: reply === undefined ? "answer" : "reply",
    at: new Date(row.at),
    replaced: !row.current,
    owner: ownerOf(row),
    question: firstLine(row.question),
    said,
  };
}

/** The list and its next page: Show more reads 50 more. */
export interface AnsweredList {
  rows: readonly AnsweredRow[];
  more: (() => void) | undefined;
  fetchingMore: boolean;
}

/** Every answer the reader gave and every reply they wrote on an ask, newest first, read under
 *  upstream's key, so a new answer reads it again. */
export function useAnsweredByYou(): Read<AnsweredList> {
  const answers = useInfiniteQuery({
    getNextPageParam: nextOffsetPage,
    initialPageParam: 0,
    queryFn: ({ pageParam }) => api.listMyAnswers({ limit: PAGE_SIZE, offset: pageParam }),
    queryKey: ["me", "answers"],
  });
  if (answers.isPending) return { state: "loading" };
  // A failed refresh keeps the rows shown and reports itself as refreshError.
  if (answers.isLoadingError) {
    return {
      state: "error",
      error: answers.error,
      retrying: answers.isFetching,
      retry: () => void answers.refetch(),
    };
  }
  return {
    state: "ready",
    data: {
      rows: answers.data.pages.flatMap((page) => page.rows ?? []).map(answeredRow),
      more: answers.hasNextPage ? () => void answers.fetchNextPage() : undefined,
      fetchingMore: answers.isFetchingNextPage,
    },
    refreshError: answers.isRefetchError ? answers.error : undefined,
  };
}
