import { ArtifactDocument as UpstreamArtifactDocument } from "@upstream-dispatch/features/artifacts/ArtifactDocument";

import { upstreamView } from "@/upstream/mark";

export const ArtifactDocument = upstreamView(UpstreamArtifactDocument);
