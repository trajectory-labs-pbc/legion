package prompts

//ci:reads skills/legion-worker/references/conflicts-and-rewrites.md TestEverySendAPushingRoleReadsOfNamesThePersonsWait reads the daemon's-ask bullet

import (
	"os"
	"path/filepath"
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

// Each statement a pushing role reads of a send the daemon now holds while its tree waits on a
// person (workflow's PushHold) names that wait in its own paragraph: the merge-forward message to
// the implementer or the merger, the CI message to the merger, and the CI settlement's wake of a
// worker. A role that reads one of these alone, as a role does when a reference points it at one
// section, otherwise reads the send as unconditional.
func TestEverySendAPushingRoleReadsOfNamesThePersonsWait(t *testing.T) {
	embedded := func(fs string, name string) func(t *testing.T) string {
		return func(t *testing.T) string {
			t.Helper()
			parts := roleParts
			if fs == "go" {
				parts = goParts
			}
			body, err := parts.ReadFile(fs + "/" + name)
			if err != nil {
				t.Fatalf("read %s/%s: %v", fs, name, err)
			}
			return string(body)
		}
	}
	skill := func(name string) func(t *testing.T) string {
		return func(t *testing.T) string {
			t.Helper()
			body, err := os.ReadFile(filepath.Join("..", "..", "..", "..", "skills", "legion-worker", "references", name))
			if err != nil {
				t.Fatalf("read skills/legion-worker/references/%s: %v", name, err)
			}
			return string(body)
		}
	}
	for _, tc := range []struct {
		file   string
		read   func(t *testing.T) string
		phrase string
	}{
		{"go/merger.md", embedded("go", "merger.md"), "the daemon sends you a merge-forward message on your role topic"},
		{"go/worker-common.md", embedded("go", "worker-common.md"), "A CI settlement that the daemon records for the head of your issue's pull request wakes you"},
		{"roles/merger.md", embedded("roles", "merger.md"), "before `merging` the daemon asks its implementer to merge the base forward"},
		{"skills/legion-worker/references/conflicts-and-rewrites.md", skill("conflicts-and-rewrites.md"),
			"Before `merging` the implementer gets a merge-forward message on its role topic"},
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
