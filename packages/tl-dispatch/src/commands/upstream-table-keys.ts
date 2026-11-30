import { useKeymapScope } from "@/upstream/keys";

/**
 * Makes upstream's `project` scope live while mounted, where upstream's Issues table binds the keys
 * its rows are walked with (`j`, `k`, `x`, `o`, Enter), as upstream's page around such a table
 * does. A fork page that mounts one calls it.
 */
export function useUpstreamTableKeys(): void {
  useKeymapScope("project");
}
