import { MarkdownBody as UpstreamMarkdownBody } from "@upstream-dispatch/features/refs/MarkdownBody";
import { MarkdownPreview as UpstreamMarkdownPreview } from "@upstream-dispatch/features/refs/MarkdownPreview";

import { upstreamView } from "@/upstream/mark";

export const MarkdownBody = upstreamView(UpstreamMarkdownBody);
export const MarkdownPreview = upstreamView(UpstreamMarkdownPreview);
