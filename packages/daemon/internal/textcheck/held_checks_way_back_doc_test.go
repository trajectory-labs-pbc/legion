package textcheck

//ci:reads docs/kubernetes.md The rollback entry lookup uses shippedPages, which reads the guide and its migration list.
//ci:reads docs/rollbacks/*.md TestTheHeldChecksWayBackIsTheDocsBlock compares the operator's rollback block with the migration header.

import "testing"

func TestTheHeldChecksWayBackIsTheDocsBlock(t *testing.T) {
	const version = 20261208120000
	const section = "Rolling back the release that keeps a held CI settlement"
	const mark = "alter table pull_requests drop column if exists held_checks;"
	migration := migrationNames(t, version)[0]
	name := "the header of " + migration
	assertIsTheGuidesBlock(t, heldBlock{Text: headersWayBack(t, version, name), Name: name, Label: "the header",
		Why: "the store test runs the header's block and an operator runs the guide's"}, section, mark)
	if err := entryLinkIn(shippedPages(t), migration, section); err != nil {
		t.Error(err)
	}
}
