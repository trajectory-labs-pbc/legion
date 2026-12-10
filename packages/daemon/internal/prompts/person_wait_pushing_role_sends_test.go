package prompts

import (
	"strings"
	"testing"
)

// personWaitWords is the condition every statement of a send the daemon holds while a tree waits on
// a person must carry, so a role that reads the statement alone does not wait for, or act on, a
// send that does not come.
const personWaitWords = "waits on a person"

// paragraphHolding is the blank-line-delimited paragraph of text that holds phrase, and whether one
// does.
func paragraphHolding(text, phrase string) (string, bool) {
	for paragraph := range strings.SplitSeq(text, "\n\n") {
		if strings.Contains(paragraph, phrase) {
			return paragraph, true
		}
	}
	return "", false
}

// goPart is one embedded Go daemon prompt part, by its name under go/, as rolePart is a role part.
func goPart(t *testing.T, name string) string {
	t.Helper()
	body, err := goParts.ReadFile("go/" + name)
	if err != nil {
		t.Fatalf("read Go daemon prompt part %s: %v", name, err)
	}
	return string(body)
}

// Each statement a pushing role reads of a send the daemon holds while its tree waits on a person
// (workflow's PushHold) names that wait in its own paragraph: the merge-forward message to the
// implementer or the merger, the CI message to the merger, the CI settlement's wake of a worker,
// and the settlement message that ends a worker's wait on a check. A role that reads one of these
// alone, as a role does when a reference points it at one section, otherwise reads the send as
// unconditional. internal/textcheck holds the skill references' statements to the same words.
func TestEverySendAPushingRoleReadsOfNamesThePersonsWait(t *testing.T) {
	for _, tc := range []struct {
		file   string
		read   func(t *testing.T) string
		phrase string
	}{
		{"go/merger.md", func(t *testing.T) string { return goPart(t, "merger.md") }, "the daemon sends you a merge-forward message on your role topic"},
		{"go/worker-common.md", func(t *testing.T) string { return goPart(t, "worker-common.md") },
			"A CI settlement that the daemon records for the head of your issue's pull request wakes you"},
		{"go/worker-common.md", func(t *testing.T) string { return goPart(t, "worker-common.md") },
			"the settlement message above, or a wake's task, tells you that CI settled"},
		{"roles/merger.md", func(t *testing.T) string { return rolePart(t, "merger.md") },
			"before `merging` the daemon asks its implementer to merge the base forward"},
	} {
		t.Run(tc.file, func(t *testing.T) {
			paragraph, found := paragraphHolding(tc.read(t), tc.phrase)
			if !found {
				t.Fatalf("%s holds no paragraph with %q: the statement moved, so read where it went and name it here", tc.file, tc.phrase)
			}
			if !strings.Contains(paragraph, personWaitWords) {
				t.Errorf("%s states %q with no %q in its paragraph:\n%s", tc.file, tc.phrase, personWaitWords, paragraph)
			}
		})
	}
}

// workPreservingPushWords is the exception every rule that has a role push nothing while its tree
// waits on a person carries: the push an update message (the pod update's ask) or a phase-ended
// message asks for keeps work the daemon would otherwise lose, so the daemon does not hold those
// sends and the rule must not forbid what they ask.
const workPreservingPushWords = "an update message or a phase-ended message asks for"

// Each rule a pushing role reads that has it push nothing while its tree waits on a person names
// that wait and the push it still makes. The worker's push rule (go/worker-common.md), which every
// pushing role composes, is what a tester or a planner woken by its backstop during the wait reads;
// the implementer's and the merger's own wait paragraphs say the same for their role.
// internal/textcheck holds the worker skill's rule to the same words.
func TestEveryPushRuleOfThePersonsWaitKeepsTheWorkPreservingPush(t *testing.T) {
	for _, tc := range []struct {
		file   string
		read   func(t *testing.T) string
		phrase string
	}{
		{"go/worker-common.md", func(t *testing.T) string { return goPart(t, "worker-common.md") },
			"Where your role pushes (the reviewer pushes nothing), push the issue branch yourself"},
		{"roles/core/implementer.md", func(t *testing.T) string { return rolePart(t, "core/implementer.md") },
			"While your tree waits on a person, push nothing to the pull request"},
		{"roles/merger.md", func(t *testing.T) string { return rolePart(t, "merger.md") },
			"While your tree waits on a person, merge nothing forward and push nothing"},
	} {
		t.Run(tc.file, func(t *testing.T) {
			paragraph, found := paragraphHolding(tc.read(t), tc.phrase)
			if !found {
				t.Fatalf("%s holds no paragraph with %q: the rule moved, so read where it went and name it here", tc.file, tc.phrase)
			}
			for _, words := range []string{personWaitWords, workPreservingPushWords} {
				if !strings.Contains(paragraph, words) {
					t.Errorf("%s states %q with no %q in its paragraph:\n%s", tc.file, tc.phrase, words, paragraph)
				}
			}
		})
	}
}
