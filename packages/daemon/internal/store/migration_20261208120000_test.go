package store

import (
	"slices"
	"testing"
)

// heldChecksVersion is the version that keeps a CI settlement a tree's wait on a person held.
const heldChecksVersion = 20261208120000

func runTheHeldChecksWayBack(t *testing.T, conn *wayBackConn) {
	t.Helper()
	const release = "the release that keeps a held CI settlement"
	if _, err := conn.run(t, wayBackOf(t, heldChecksVersion, release), ""); err != nil {
		t.Fatalf("run the way back of %s: %v", release, err)
	}
}

// The database before the upgrade holds every lower migration and a pull request. The migration
// adds held_checks, null on that row; a value written to it reads back. The way back drops the
// column and its version row, and the roll forward adds the column again, null.
func TestHeldChecksMigrationAndWayBack(t *testing.T) {
	t.Parallel()
	ctx := t.Context()
	st := emptyStore(t)
	migrateThrough(t, st, heldChecksVersion-1)
	exec := func(sql string) {
		t.Helper()
		if _, err := st.Pool().Exec(ctx, sql); err != nil {
			t.Fatal(err)
		}
	}
	exec(`insert into issues (key, tree, project, title, phase, generation, status, rank, last_dispatch_seq, default_branch)
		values ('ACME-1', 'ACME-1', 'ACME', 'holds', 'implementing', 1, 'in_progress', 'A', 1, 'main')`)
	exec(`insert into pull_requests (issue, repo, number, branch, state, base, head_sha, head_updated_at,
		failing, cancelled, fix_attempts, blocked_attempts, check_runs, generation, snapshot, head_counted, review_seen)
		values ('ACME-1', 'acme/widgets', 7, 'legion/ACME-1', 'open', 'main', 'head', now(), '[]', '[]', 0, 0, '[]', 1, '', '', 0)`)
	const held = `select coalesce(held_checks::text, 'null') from pull_requests where issue = 'ACME-1'`
	migrateAndRead := func() {
		t.Helper()
		if _, err := st.Migrate(ctx); err != nil {
			t.Fatal(err)
		}
		if got := rowsAsText(t, st, held); !slices.Equal(got, []string{"null"}) {
			t.Fatalf("held_checks after the migration = %q, want null on the row it found", got)
		}
	}
	migrateAndRead()
	exec(`update pull_requests set held_checks = '{"head": "head", "line": "CI settled at head"}' where issue = 'ACME-1'`)
	if got := rowsAsText(t, st, `select held_checks->>'line' from pull_requests where issue = 'ACME-1'`); !slices.Equal(got, []string{"CI settled at head"}) {
		t.Fatalf("held_checks read back = %q, want the line written", got)
	}
	runTheHeldChecksWayBack(t, openWayBackConn(t, st))
	if got := timesRecorded(t, st, heldChecksVersion); got != 0 {
		t.Fatalf("version %d rows after way back = %d, want none", heldChecksVersion, got)
	}
	const column = `select count(*)::text from information_schema.columns
		where table_schema = current_schema() and table_name = 'pull_requests' and column_name = 'held_checks'`
	if got := rowsAsText(t, st, column); !slices.Equal(got, []string{"0"}) {
		t.Fatalf("held_checks columns after way back = %v, want none", got)
	}
	migrateAndRead()
}
