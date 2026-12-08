package prompts

//ci:reads skills/legion-architect/references/acceptance.md TestEveryOtherStatementOfAHeldSendNamesThePersonsWait reads the conflicting-head paragraph

import (
	"os"
	"path/filepath"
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
	part := func(name string) func(t *testing.T) string {
		return func(t *testing.T) string {
			t.Helper()
			body, err := goParts.ReadFile("go/" + name)
			if err != nil {
				t.Fatalf("read go/%s: %v", name, err)
			}
			return string(body)
		}
	}
	for _, tc := range []struct {
		file   string
		read   func(t *testing.T) string
		phrase string
	}{
		{"go/worker-common.md", part("worker-common.md"), "the daemon waits for the phase owner's session and tells it once for that head"},
		{"go/architect-common.md", part("architect-common.md"), "The daemon asks the implementer before `merging` and the merger in `merging`."},
		{"skills/legion-architect/references/acceptance.md", func(t *testing.T) string {
			t.Helper()
			body, err := os.ReadFile(filepath.Join("..", "..", "..", "..", "skills", "legion-architect", "references", "acceptance.md"))
			if err != nil {
				t.Fatalf("read skills/legion-architect/references/acceptance.md: %v", err)
			}
			return string(body)
		}, "the daemon asks the implementer to merge the base forward only when the next step needs a mergeable head"},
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
