package textcheck

//ci:reads skills/legion-worker/references/conflicts-and-rewrites.md TestEverySkillStatementOfAHeldSendNamesThePersonsWait reads the daemon's-ask bullet
//ci:reads skills/legion-architect/references/acceptance.md TestEverySkillStatementOfAHeldSendNamesThePersonsWait reads the conflicting-head paragraph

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
// architect's conflicting-head paragraph, which says the daemon asks the implementer before
// merging. A role that reads one of these alone, as a role does when a reference points it at one
// section, otherwise reads the send as unconditional.
func TestEverySkillStatementOfAHeldSendNamesThePersonsWait(t *testing.T) {
	for _, tc := range []struct {
		file   string
		phrase string
	}{
		{"skills/legion-worker/references/conflicts-and-rewrites.md",
			"Before `merging` the implementer gets a merge-forward message on its role topic"},
		{"skills/legion-architect/references/acceptance.md",
			"the daemon asks the implementer to merge the base forward only when the next step needs a mergeable head"},
	} {
		t.Run(tc.file, func(t *testing.T) {
			body, err := os.ReadFile(filepath.Join("..", "..", "..", "..", filepath.FromSlash(tc.file)))
			if err != nil {
				t.Fatalf("read %s: %v", tc.file, err)
			}
			paragraph, found := "", false
			for candidate := range strings.SplitSeq(string(body), "\n\n") {
				if strings.Contains(candidate, tc.phrase) {
					paragraph, found = candidate, true
					break
				}
			}
			if !found {
				t.Fatalf("%s holds no paragraph with %q: the statement moved, so read where it went and name it here", tc.file, tc.phrase)
			}
			if !strings.Contains(paragraph, personWaitWords) {
				t.Errorf("%s states %q with no %q in its paragraph:\n%s", tc.file, tc.phrase, personWaitWords, paragraph)
			}
		})
	}
}
