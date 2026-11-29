import type { Agent } from "@/upstream/contract";
import { answerReads, json } from "./network";

/** A running agent session named Planner, as the agent list gives it. */
export const PLANNER: Agent = {
  capabilities: [],
  dir: "/workspaces/planner",
  host: "build-host",
  last_activity: new Date().toISOString(),
  last_seen: Date.now(),
  machine_id: "build-host",
  open_asks: 0,
  roles: [],
  session_id: "planner-session",
  state: "running",
  title: "Planner",
};

/** Answers the reads a reference picker makes: the agent list with Planner in it, no people,
 *  a search that finds nothing, and no issue's people or project's components to offer. */
export function answerPickerReads(): void {
  answerReads(["/api/v1/agents"], () => json([PLANNER]));
  answerReads(["/api/v1/users"], () => json({ users: [] }));
  answerReads(["/api/v1/search/results"], () => json({ results: [] }));
  const none = () => json({ code: "NOT_FOUND", error: "not found" }, 404);
  answerReads(["/api/v1/issues/:key/collaborators", "/api/v1/projects/:key/architecture"], none);
}

/** The Markdown a pick of Planner writes, after `before`. */
export const plannerMention = (before: string) =>
  new RegExp(`^${before}\\[@Planner\\]\\(dispatch://[^)]+\\)$`);
