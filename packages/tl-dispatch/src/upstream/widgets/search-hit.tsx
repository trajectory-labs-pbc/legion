import { AskResolutionLine as UpstreamAskResolutionLine } from "@upstream-dispatch/features/refs/AgentName";
import { RefKindIcon as UpstreamRefKindIcon } from "@upstream-dispatch/features/refs/kind-icons";
import { MarkdownPreview as UpstreamMarkdownPreview } from "@upstream-dispatch/features/refs/MarkdownPreview";
import {
  DeletedBody as UpstreamDeletedBody,
  EditedMark as UpstreamEditedMark,
} from "@upstream-dispatch/features/refs/PostMarks";

import { upstreamView } from "@/upstream/mark";

// What a search hit's row reads: its kind's glyph, its text cut to its line with the matched
// words marked, a post's edited and deleted marks, and how an ask was resolved.
export { ReferenceHostIs } from "@upstream-dispatch/features/refs/reference-host";
export const RefKindIcon = upstreamView(UpstreamRefKindIcon);
export const MarkdownPreview = upstreamView(UpstreamMarkdownPreview);
export const EditedMark = upstreamView(UpstreamEditedMark);
export const DeletedBody = upstreamView(UpstreamDeletedBody);
export const AskResolutionLine = upstreamView(UpstreamAskResolutionLine);
