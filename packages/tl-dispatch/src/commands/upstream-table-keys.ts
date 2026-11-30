import { useKeymap, useKeymapScope } from "@/upstream/keys";

/**
 * Makes upstream's `project` scope live while mounted, where upstream's Issues table binds the keys
 * its rows are walked with (`j`, `k`, `x`, `o`, Enter), as upstream's page around such a table
 * does. A fork page that mounts one calls it.
 */
export function useUpstreamTableKeys(): void {
  useKeymapScope("project");
}

/**
 * `v` toggles a project's issues between the List and the Board, in the `project` scope, as
 * upstream's project page binds it: it runs only while that scope is live, which the Issues tab
 * makes it (`useUpstreamTableKeys`), and never in a text field.
 */
export function useIssueViewKey(toggle: () => void): void {
  useKeymap("project", [
    { id: "toggle-view", keys: "v", label: "Toggle List / Board", run: toggle },
  ]);
}
