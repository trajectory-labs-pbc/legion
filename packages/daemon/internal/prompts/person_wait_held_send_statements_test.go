package prompts

//ci:reads skills/legion-architect/references/acceptance.md TestEveryOtherStatementOfAHeldSendNamesThePersonsWait reads the conflicting-head paragraph

import (
	"strings"
	"testing"
)

// The statements of a held send that TestEverySendAPushingRoleReadsOfNamesThePersonsWait does not
// name: the phase worker's conflict paragraph, which every worker composes (go/worker-common.md),
// says the daemon tells the phase owner of a conflict and asks the merger in merging; the
// architect's checks-red paragraph (go/architect-common.md) and its conflicting-head paragraph
// (legion-architect's acceptance reference) say the daemon asks the implementer before merging
// and the merger in merging. Each send is held while the tree waits on a person (workflow's
// PushHold), so each paragraph names that wait.
func TestEveryOtherStatementOfAHeldSendNamesThePersonsWait(t *testing.T) {
	for _, tc := range []struct {
		file   string
		read   func(t *testing.T) string
		phrase string
	}{
		{"go/worker-common.md", func(t *testing.T) string { return goPart(t, "worker-common.md") },
			"the daemon waits for the phase owner's session and tells it once for that head"},
		{"go/architect-common.md", func(t *testing.T) string { return goPart(t, "architect-common.md") },
			"The daemon asks the implementer before `merging` and the merger in `merging`."},
		{"skills/legion-architect/references/acceptance.md",
			func(t *testing.T) string { return repoFile(t, "skills/legion-architect/references/acceptance.md") },
			"the daemon asks the implementer to merge the base forward only when the next step needs a mergeable head"},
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
