package textcheck

//ci:reads skills/legion-worker/references/conflicts-and-rewrites.md TestEverySkillStatementOfAHeldSendNamesThePersonsWait reads the daemon's-ask bullet
//ci:reads skills/legion-architect/references/acceptance.md TestEverySkillStatementOfAHeldSendNamesThePersonsWait reads the conflicting-head paragraph and the squash bullet
//ci:reads skills/legion-worker/references/conflicts-and-rewrites.md TestTheSkillsPushRuleOfThePersonsWaitKeepsTheWorkPreservingPush reads the wait's push rule
//ci:reads skills/legion-worker/references/conflicts-and-rewrites.md TestTheSkillsNoMergeForwardStatementNamesTheMessagesOfAnEarlierAsk reads the wait's merge-forward statement

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
)

// personWaitWords is the condition every statement of a send the daemon holds while a tree waits on
// a person must carry, so a role that reads the statement alone does not wait for, or act on, a
// send that does not come. internal/prompts holds the role prompts' statements to the same words.
const personWaitWords = "waits on a person"

// Each statement a skill reference makes of a send the daemon holds while a tree waits on a person
// (workflow's PushHold) names that wait in its own paragraph, as internal/prompts holds the role
// prompts' statements to: the worker's merge-forward bullet, which a pushing role reads, and the
// architect's conflicting-head paragraph and its squash bullet, which say the daemon asks for the
// merge forward itself. A role that reads one of these alone, as a role does when a reference
// points it at one section, otherwise reads the send as unconditional.
func TestEverySkillStatementOfAHeldSendNamesThePersonsWait(t *testing.T) {
	for _, tc := range []struct {
		file   string
		phrase string
	}{
		{"skills/legion-worker/references/conflicts-and-rewrites.md",
			"Before `merging` the implementer gets a merge-forward message on its role topic"},
		{"skills/legion-architect/references/acceptance.md",
			"the daemon asks the implementer to merge the base forward only when the next step needs a mergeable head"},
		{"skills/legion-architect/references/acceptance.md",
			"Past `implementing`, the daemon asks for that merge itself"},
	} {
		t.Run(tc.file, func(t *testing.T) {
			paragraph := skillParagraph(t, tc.file, tc.phrase)
			if !strings.Contains(paragraph, personWaitWords) {
				t.Errorf("%s states %q with no %q in its paragraph:\n%s", tc.file, tc.phrase, personWaitWords, paragraph)
			}
		})
	}
}

// skillParagraph is the blank-line-delimited paragraph of the repository file named file that
// holds phrase, failing the test where none does.
func skillParagraph(t *testing.T, file, phrase string) string {
	t.Helper()
	body, err := os.ReadFile(filepath.Join("..", "..", "..", "..", filepath.FromSlash(file)))
	if err != nil {
		t.Fatalf("read %s: %v", file, err)
	}
	for candidate := range strings.SplitSeq(string(body), "\n\n") {
		if strings.Contains(candidate, phrase) {
			return candidate
		}
	}
	t.Fatalf("%s holds no paragraph with %q: the statement moved, so read where it went and name it here", file, phrase)
	return ""
}

// workPreservingPushWords is the exception the worker skill's rule that no role pushes while the
// tree waits on a person carries: the push an update message or a phase-ended message asks for
// keeps work the daemon would otherwise lose. internal/prompts holds the role prompts' rules to
// the same words.
const workPreservingPushWords = "an update message or a phase-ended message asks for"

// The worker skill's rule that no role pushes while the tree waits on a person names the push a
// role still makes, as internal/prompts holds the role prompts' rules to: the one an update message
// or a phase-ended message asks for, which the daemon does not hold.
func TestTheSkillsPushRuleOfThePersonsWaitKeepsTheWorkPreservingPush(t *testing.T) {
	const file = "skills/legion-worker/references/conflicts-and-rewrites.md"
	paragraph := skillParagraph(t, file, "While the tree waits on a person, no role merges the base forward")
	if !strings.Contains(paragraph, workPreservingPushWords) {
		t.Errorf("%s states the wait's push rule with no %q in its paragraph:\n%s", file, workPreservingPushWords, paragraph)
	}
}

// sentBeforeTheWaitWords is the exception the worker skill's statement that the wait sends a role
// that pushes no merge-forward message carries: the hold, the landed message and the withdrawal of a
// merge whose ask reached its role before the wait began go as ever. internal/prompts holds every
// role's statement in go/worker-common.md to the same words.
const sentBeforeTheWaitWords = "save the hold, the landed message and the withdrawal of a merge asked for before the wait began"

// The worker skill's statement that the daemon sends a role that pushes no merge-forward message
// while the tree waits on a person names the ones it still sends, as internal/prompts holds the
// role prompts' statements to.
func TestTheSkillsNoMergeForwardStatementNamesTheMessagesOfAnEarlierAsk(t *testing.T) {
	const file = "skills/legion-worker/references/conflicts-and-rewrites.md"
	paragraph := skillParagraph(t, file, "The daemon sends no merge-forward message, conflict notice or CI message to a role that pushes")
	if !strings.Contains(paragraph, sentBeforeTheWaitWords) {
		t.Errorf("%s states the wait's merge-forward rule with no %q in its paragraph:\n%s", file, sentBeforeTheWaitWords, paragraph)
	}
}
