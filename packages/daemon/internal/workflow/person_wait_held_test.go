package workflow

import (
	"bytes"
	"context"
	"reflect"
	"strings"
	"testing"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/sjawhar/legion/daemon/internal/claim"
	"github.com/sjawhar/legion/daemon/internal/classify"
	"github.com/sjawhar/legion/daemon/internal/intake"
	"github.com/sjawhar/legion/daemon/internal/phase"
	"github.com/sjawhar/legion/daemon/internal/pods"
	"github.com/sjawhar/legion/daemon/internal/record"
)

// reviewedConflict is LEGION-208 in reviewing, its head conflicting with main and no run of the
// required check ci on it, the implementer's launch 1 up and, where waits, its tree waiting on a
// person: the reviewer completes its technical review at the head, which asks one read
// (technicalReviewReadOwed), and the read that decides finds the checks concluded with ci not run,
// which asks the implementer to merge main forward (classify.ConflictNeedsMerge).
func reviewedConflict(t *testing.T, waits bool) *pgxpool.Pool {
	t.Helper()
	pr := settledGreen()
	pr.ConflictingHead = conflictHead
	pool := seedConflictIssue(t, phase.Reviewing, "needs_review", pr)
	seedLaunch(t, pool, 1)
	if waits {
		waitsOnThePerson(t, pool)
	}
	engine := readsAfter(time.Minute)
	var reads []string
	engine.cfg.ReadMergeState = func(key string) { reads = append(reads, key) }
	applyRefusingNothing(t, pool, engine, intake.HandoffComplete{Generation: 1, Issue: "LEGION-208", Role: claim.RoleReviewer,
		Claim: "reviewer-claim", Summary: "technical review finished", Commit: conflictHead, HandoffRecord: "review-1", HandoffVersion: 1})
	if !reflect.DeepEqual(reads, []string{"LEGION-208"}) {
		t.Fatalf("the technical review asked reads of %v, want one of LEGION-208", reads)
	}
	applyRefusingNothing(t, pool, readsAfter(2*time.Minute), reviewDecidingRead)
	return pool
}

// reviewDecidingRead is the read of #42 that decides reviewedConflict's merge.
var reviewDecidingRead = conflictingRead(&record.BaseRules{Required: []string{"ci"}})

// A technical review that completes at a conflicting head while the tree waits on a person is
// read as it is with no question open: the read that decides the merge records the implementer's
// ask, told to no launch (record.MergeForward.SentLaunch 0), so every reader of the record's ask
// reads it as owed. The reviewer gets its hold and no conflict notice (tellConfirmedConflict), and
// the architect its checks-red and no review-stuck notice (finishDeferredReview), nor one at the
// deadline of the review's wait for a read (expireDeferredReviews) or at a later read
// (settleReview). Only the implementer's ask waits, and the end of the wait sends it once to the
// implementer's live launch (resumePushes). The control asks the implementer at the read.
func TestAPersonsWaitKeepsTheReviewOfAConflictingHead(t *testing.T) {
	t.Parallel()
	why := record.ConflictCheckNotGreen
	for _, waits := range []bool{true, false} {
		name := "control: no question open"
		if waits {
			name = "with the question open"
		}
		t.Run(name, func(t *testing.T) {
			t.Parallel()
			pool := reviewedConflict(t, waits)
			want := []record.MergeForwardMessage{heldIn(claim.RoleReviewer, phase.Reviewing, why)}
			if !waits {
				want = append([]record.MergeForwardMessage{implementerAsked(phase.Reviewing, why)}, want...)
			}
			// Each reader of the record's ask is checked on its own, so a run names every one that
			// read the ask as not owed.
			told := func(when string) {
				t.Helper()
				if got := mergeForwardMessages(t, pool); !reflect.DeepEqual(got, want) {
					t.Errorf("merge-forward messages %+v %s, want %+v", got, when, want)
				}
				if notices := conflictNotices(t, pool); len(notices) != 0 {
					t.Errorf("conflict notices to %v %s, want none: the record holds the ask", notices, when)
				}
				if got := capNotices(t, pool, "review-stuck"); got != 0 {
					t.Errorf("review-stuck notices %d %s, want none: the merge forward is owed", got, when)
				}
				if got := capNotices(t, pool, "checks-red"); got != 1 {
					t.Errorf("checks-red notices %d %s, want the architect's one", got, when)
				}
			}
			told("after the deciding read")
			asked := recordedPR(t, pool, "LEGION-208").MergeForward
			if asked == nil || asked.Asked() != claim.RoleImplementer || asked.Head != conflictHead || asked.Phase != phase.Reviewing ||
				asked.Why != why || asked.SentLaunch != 0 {
				t.Errorf("the record's merge forward = %+v, want the implementer's ask of %s made in reviewing for %s, told to no launch", asked, conflictHead, why)
			}
			deadline := time.Minute + classify.NullMergeableTellAfter
			applyRefusingNothing(t, pool, readsAfter(deadline+time.Minute), intake.EntrySweep{})
			applyRefusingNothing(t, pool, readsAfter(deadline+2*time.Minute), reviewDecidingRead)
			told("after the review's deadline and a later read")
			if !waits {
				return
			}
			closesTheQuestion(t, pool, readsAfter(deadline+3*time.Minute))
			want = append(want, sentAgain(implementerAsked(phase.Reviewing, why), 1))
			told("once the question closed")
		})
	}
}

// A reviewer that completes its technical review at a conflicting head whose merge forward the
// record already holds, asked in reviewing while the tree waits on a person, is not told its round
// is stuck (settleReview): the merge is owed, so no read is asked for the review either
// (technicalReviewReadOwed), and the end of the wait sends the implementer the ask once. The
// control, with no question open, tells the reviewer nothing either.
func TestAPersonsWaitKeepsAReviewAtAHeadWhoseMergeIsOwed(t *testing.T) {
	t.Parallel()
	why := record.ConflictCheckNotGreen
	for _, waits := range []bool{true, false} {
		name := "control: no question open"
		if waits {
			name = "with the question open"
		}
		t.Run(name, func(t *testing.T) {
			t.Parallel()
			pr := settledGreen()
			pr.ConflictingHead = conflictHead
			pool := seedConflictIssue(t, phase.Reviewing, "needs_review", pr)
			seedLaunch(t, pool, 1)
			if waits {
				waitsOnThePerson(t, pool)
			}
			legacyRoundAsk(t, pool, time.Minute, why)
			if asked := recordedPR(t, pool, "LEGION-208").MergeForward; waits && asked.SentLaunch != 0 {
				t.Fatalf("the record's merge forward = %+v while the tree waits on a person, want it told to no launch", asked)
			}
			engine := readsAfter(2 * time.Minute)
			var reads []string
			engine.cfg.ReadMergeState = func(key string) { reads = append(reads, key) }
			applyRefusingNothing(t, pool, engine, intake.HandoffComplete{Generation: 1, Issue: "LEGION-208", Role: claim.RoleReviewer,
				Claim: "reviewer-claim", Summary: "technical review finished", Commit: conflictHead, HandoffRecord: "review-1", HandoffVersion: 1})
			if len(reads) != 0 {
				t.Errorf("the technical review asked reads of %v, want none: the merge forward is owed", reads)
			}
			if got := capNotices(t, pool, "review-stuck"); got != 0 {
				t.Errorf("review-stuck notices %d after the technical review, want none: the merge forward is owed", got)
			}
			want := []record.MergeForwardMessage{heldIn(claim.RoleReviewer, phase.Reviewing, why)}
			if !waits {
				want = append([]record.MergeForwardMessage{implementerAsked(phase.Reviewing, why)}, want...)
			}
			if got := mergeForwardMessages(t, pool); !reflect.DeepEqual(got, want) {
				t.Errorf("merge-forward messages %+v after the technical review, want %+v", got, want)
			}
			if !waits {
				return
			}
			closesTheQuestion(t, pool, readsAfter(3*time.Minute))
			want = append(want, sentAgain(implementerAsked(phase.Reviewing, why), 1))
			if got := mergeForwardMessages(t, pool); !reflect.DeepEqual(got, want) {
				t.Errorf("merge-forward messages %+v once the question closed, want %+v", got, want)
			}
		})
	}
}

// While the tree waits on a person, a relaunch of the reviewer while the implementer's merge
// forward is owed holds the reviewer as ever (holdStartedWorker): the reviewer pushes nothing, so
// its hold waits for nothing and no held line names it. The control holds it the same.
func TestAPersonsWaitHoldsTheRelaunchedReviewerAsEver(t *testing.T) {
	t.Parallel()
	for _, waits := range []bool{true, false} {
		name := "control: no question open"
		if waits {
			name = "with the question open"
		}
		t.Run(name, func(t *testing.T) {
			t.Parallel()
			pool := reviewedConflict(t, waits)
			before := len(mergeForwardMessages(t, pool))
			var logged bytes.Buffer
			applyRefusingNothing(t, pool, loggingEngine(3*time.Minute, &logged),
				intake.ClaimReady{Issue: "LEGION-208", Role: claim.RoleReviewer, Launch: 2})
			var held []claim.Role
			for _, message := range mergeForwardMessages(t, pool)[before:] {
				if message.Step == record.MergeForwardHold {
					held = append(held, message.Role)
				}
			}
			if !reflect.DeepEqual(held, []claim.Role{claim.RoleReviewer}) {
				t.Fatalf("the reviewer's launch 2 was held %v, want the reviewer held once", held)
			}
			if lines := heldLines(t, &logged); lines != 0 {
				t.Fatalf("log %s holds %d sends at the reviewer's ready, want none", logged.String(), lines)
			}
		})
	}
}

// A conflict notice queued before the tree began to wait on a person, whose row the executor's
// fence then ended undelivered (ConflictNoticeAt, ConflictNoticeEnded), is sent once at the end of
// the wait to its owner's live launch (resumePushes, tellConflictAgain): the wait held its row,
// and no ready comes for a launch already up.
func TestThePersonsWaitEndSendsTheConflictNoticeItHeld(t *testing.T) {
	t.Parallel()
	pool := seedConflictIssue(t, phase.Implementing, "in_progress", settledGreen("ci"))
	seedLaunch(t, pool, 1)
	confirmsConflict(t, pool, &record.BaseRules{Required: []string{"ci"}})
	notice := queuedConflictNotice(t, pool)
	token := claim.Token(notice.Role)
	waitsOnThePerson(t, pool)
	hold := readsAfter(2 * conflictConfirmWait).pushHold()
	inCommitScope(t, pool, func(ctx context.Context, tx pgx.Tx) error {
		issue, _, err := ConflictNoticeAt(ctx, record.NewStore(), tx, hold, "LEGION-208", *notice.Conflict, token)
		if err == nil && issue != nil {
			t.Fatalf("the notice queued before the wait is delivered while the tree waits on a person, want it left undelivered")
		}
		return err
	})
	if _, err := pool.Exec(t.Context(), `delete from outbox where kind = $1 and issue = 'LEGION-208' and payload->'conflict' is not null`,
		string(record.OutboxKindRoleMessage)); err != nil {
		t.Fatalf("finish the notice's row: %v", err)
	}
	inCommitScope(t, pool, func(ctx context.Context, tx pgx.Tx) error {
		return ConflictNoticeEnded(ctx, record.NewStore(), tx, hold, "LEGION-208", *notice.Conflict, token, false, 0, 1,
			firstConflictRead.Add(2*conflictConfirmWait))
	})
	if notices := conflictNotices(t, pool); len(notices) != 0 {
		t.Fatalf("conflict notices to %v after the row ended undelivered while the tree waits on a person, want none", notices)
	}
	closesTheQuestion(t, pool, readsAfter(3*conflictConfirmWait))
	type sent struct {
		role   string
		launch uint64
	}
	var notices []sent
	for _, row := range queuedRows(t, pool) {
		if message, ok := row.payload.(record.RoleMessage); ok && message.Conflict != nil {
			notices = append(notices, sent{message.Role, message.Conflict.SentLaunch})
		}
	}
	if want := []sent{{implementerToken, 1}}; !reflect.DeepEqual(notices, want) {
		t.Fatalf("conflict notices %+v once the question closed, want %+v", notices, want)
	}
}

// At the end of the wait the worker the owed ask keeps waiting is held with the ask it sends
// (resumePushes, holdStartedWorker). On the default steps the implementer was asked in testing and
// the tester held, both delivered; with the implementer's launch 2 up when the question closes, the
// end of the wait asks the implementer once, at launch 2, and holds the tester once.
func TestThePersonsWaitEndHoldsTheWorkerWithTheAsk(t *testing.T) {
	t.Parallel()
	why := record.ConflictRequiresCurrent
	pool := testerHeldWhileTheImplementerMerges(t)
	asksDelivered(t, pool, 1)
	if _, err := pool.Exec(t.Context(), `delete from outbox where kind = $1 and issue = 'LEGION-208' and payload->>'step' = $2`,
		string(record.OutboxKindMergeForward), string(record.MergeForwardHold)); err != nil {
		t.Fatalf("deliver the tester's hold: %v", err)
	}
	seedLaunch(t, pool, 2)
	waitsOnThePerson(t, pool)
	closesTheQuestion(t, pool, readsAfter(3*time.Minute))
	want := []record.MergeForwardMessage{sentAgain(implementerAsked(phase.Testing, why), 2), heldIn(claim.RoleTester, phase.Testing, why)}
	if got := mergeForwardMessages(t, pool); !reflect.DeepEqual(got, want) {
		t.Fatalf("merge-forward messages %+v once the question closed, want %+v", got, want)
	}
}

// A settlement told before the tree began to wait on a person is not told again when the wait
// ends: the wait held no CI message (markHeldChecks), so its end tells nobody (tellHeldChecks).
func TestThePersonsWaitEndTellsNoSettlementItDidNotHold(t *testing.T) {
	t.Parallel()
	architect := treeRoleToken(t, "LEGION-208", claim.RoleArchitect)
	pool := seedConflictIssue(t, phase.Implementing, "in_progress", settledGreen("lint"))
	applyRefusingNothing(t, pool, readsAfter(0), redSettlement)
	told := checksMessages(t, pool)
	if want := []string{architect, implementerToken}; !reflect.DeepEqual(told, want) {
		t.Fatalf("the checks message went to %v before the wait, want %v", told, want)
	}
	waitsOnThePerson(t, pool)
	closesTheQuestion(t, pool, readsAfter(time.Minute))
	if got := checksMessages(t, pool); !reflect.DeepEqual(got, told) {
		t.Fatalf("the checks messages went to %v once the question closed, want %v: the wait held nothing", got, told)
	}
}

// The settlement a wait held is kept on the pull request's row (PullRequest.HeldChecks), not in
// the daemon's memory, so a daemon started after the hold still tells it at the wait's end. The
// engine that closes the question shares nothing with the one that held the settlement but the
// database: it reads the mark from the row, tells the implementer once, and clears the mark.
func TestAHeldSettlementOutlivesTheDaemonThatHeldIt(t *testing.T) {
	t.Parallel()
	architect := treeRoleToken(t, "LEGION-208", claim.RoleArchitect)
	pool := seedConflictIssue(t, phase.Implementing, "in_progress", settledGreen("lint"))
	waitsOnThePerson(t, pool)
	applyRefusingNothing(t, pool, readsAfter(0), redSettlement)
	if got := checksMessages(t, pool); !reflect.DeepEqual(got, []string{architect}) {
		t.Fatalf("the checks message went to %v while the tree waits on a person, want the architect alone", got)
	}
	if held := recordedPR(t, pool, "LEGION-208").HeldChecks; held == nil || held.Head != conflictHead {
		t.Fatalf("the pull request's row holds the held settlement %+v, want a settlement of %s", held, conflictHead)
	}
	closesTheQuestion(t, pool, mergingEngineAt(firstConflictRead.Add(time.Minute)))
	if got, want := checksMessages(t, pool), []string{architect, implementerToken}; !reflect.DeepEqual(got, want) {
		t.Fatalf("the checks messages went to %v once the question closed, want %v", got, want)
	}
	if held := recordedPR(t, pool, "LEGION-208").HeldChecks; held != nil {
		t.Fatalf("the pull request's row holds the held settlement %+v after the wait's end told it, want none", held)
	}
}

// A settlement the wait held from a released role that pushes wakes that role at the wait's end,
// as the settlement would have woken it with no question open (wakeOnSettlement): the outbox ends
// a role message to a released claim undelivered (the daemon's outbox.roleMessage), so a CI
// message alone would reach nobody. The released implementer is woken once with the settlement's
// task, and is sent no CI message beside it.
func TestThePersonsWaitEndWakesTheReleasedRoleItHeldTheSettlementFrom(t *testing.T) {
	t.Parallel()
	rig := newWakeRig(t)
	waitsOnThePerson(t, rig.pool)
	rig.apply("settled", settlement("head1", "build"))
	if starts := wakeStarts(t, rig.pool); len(starts) != 0 {
		t.Fatalf("wake starts %+v while the tree waits on a person, want none", starts)
	}
	closesTheQuestion(t, rig.pool, rig.engine)
	oneWake(t, rig.pool, claim.RoleImplementer, pods.WakeChecks, "head1", "build")
	implementer := string(wakeToken(t, claim.RoleImplementer))
	for _, row := range queuedRows(t, rig.pool) {
		if message, ok := row.payload.(record.RoleMessage); ok && message.Role == implementer && strings.HasPrefix(message.Body, "Pull request #42: ") {
			t.Fatalf("the end of the wait sent the woken implementer the CI message %q, want its wake alone", message.Body)
		}
	}
}

// A held red settlement still stands when a later settlement of the wait changes only skipped
// runs: a review's Large PR lanes job skips, a check name new to the head, so the line moves while
// no role is told of it (tellChecks). The end of the wait judges the mark by its head alone, so it
// tells the implementer the settlement standing for the head once, naming the red check.
func TestAHeldRedSettlementOutlivesASkipOnlySettlementOfTheWait(t *testing.T) {
	t.Parallel()
	architect := treeRoleToken(t, "LEGION-208", claim.RoleArchitect)
	pool := seedConflictIssue(t, phase.Implementing, "in_progress", settledGreen("lint"))
	waitsOnThePerson(t, pool)
	applyRefusingNothing(t, pool, readsAfter(0), redSettlement)
	skipOnly := redSettlement
	skipOnly.Generation, skipOnly.Snapshot = 2, "red-and-skipped"
	skipOnly.CheckRuns = []record.AttemptRun{{Name: "lint", ID: 7}, skippedRun("large-pr-lanes", 8)}
	applyRefusingNothing(t, pool, readsAfter(time.Minute), skipOnly)
	if got := checksMessages(t, pool); !reflect.DeepEqual(got, []string{architect}) {
		t.Fatalf("the checks messages went to %v during the wait, want the architect's one: a skipped run is news to no role", got)
	}
	closesTheQuestion(t, pool, readsAfter(2*time.Minute))
	if got, want := checksMessages(t, pool), []string{architect, implementerToken}; !reflect.DeepEqual(got, want) {
		t.Fatalf("the checks messages went to %v once the question closed, want %v: the red lint still stands", got, want)
	}
	for _, row := range queuedRows(t, pool) {
		if message, ok := row.payload.(record.RoleMessage); ok && message.Role == implementerToken && !strings.Contains(message.Body, `"lint" failed`) {
			t.Fatalf("the end of the wait told the implementer %q, want the red lint named", message.Body)
		}
	}
}

// A held red settlement of a head the pull request has left is told to nobody at the wait's end:
// it no longer stands for the head, and the head the pull request moved to has a settlement of its
// own to come. The end of the wait still clears the mark.
func TestAHeldSettlementOfAHeadThePullRequestLeftIsToldToNobody(t *testing.T) {
	t.Parallel()
	architect := treeRoleToken(t, "LEGION-208", claim.RoleArchitect)
	pool := seedConflictIssue(t, phase.Implementing, "in_progress", settledGreen("lint"))
	waitsOnThePerson(t, pool)
	applyRefusingNothing(t, pool, readsAfter(0), redSettlement)
	applyRefusingNothing(t, pool, readsAfter(time.Minute), intake.PullRequestSynchronized{Repo: "sjawhar/legion", Number: 42,
		Branch: "legion/LEGION-208", Base: "main", HeadSHA: forwardHead, Before: conflictHead})
	closesTheQuestion(t, pool, readsAfter(2*time.Minute))
	if got := checksMessages(t, pool); !reflect.DeepEqual(got, []string{architect}) {
		t.Fatalf("the checks messages went to %v once the question closed, want the architect's one from the wait: the held head was left", got)
	}
	if held := recordedPR(t, pool, "LEGION-208").HeldChecks; held != nil {
		t.Fatalf("the pull request's row holds the held settlement %+v after the wait's end, want it cleared", held)
	}
}

// The end of the wait clears the mark of every pull request of the tree, whether or not it tells
// anyone: a pull request closed during the wait sends nothing at the end, and keeps no mark a
// later wait of the tree would read as its own.
func TestThePersonsWaitEndClearsTheMarkOfAClosedPullRequest(t *testing.T) {
	t.Parallel()
	architect := treeRoleToken(t, "LEGION-208", claim.RoleArchitect)
	pool := seedConflictIssue(t, phase.Implementing, "in_progress", settledGreen("lint"))
	waitsOnThePerson(t, pool)
	applyRefusingNothing(t, pool, readsAfter(0), redSettlement)
	applyRefusingNothing(t, pool, readsAfter(time.Minute), intake.PullRequestClosed{Repo: "sjawhar/legion", Number: 42,
		HeadSHA: conflictHead, UpdatedAt: firstConflictRead.Add(time.Minute)})
	if held := recordedPR(t, pool, "LEGION-208").HeldChecks; held == nil {
		t.Fatalf("the closed pull request's row holds no held settlement before the wait ends: this test proves nothing without it")
	}
	closesTheQuestion(t, pool, readsAfter(2*time.Minute))
	if got := checksMessages(t, pool); !reflect.DeepEqual(got, []string{architect}) {
		t.Fatalf("the checks messages went to %v once the question closed, want the architect's one from the wait", got)
	}
	if held := recordedPR(t, pool, "LEGION-208").HeldChecks; held != nil {
		t.Fatalf("the closed pull request's row holds the held settlement %+v after the wait's end, want it cleared", held)
	}
}

// A member of the tree that leaves the workflow during the wait keeps no mark of it: the end of
// the wait clears the mark of every member's pull request, and tells the settlement only to the
// members still in the workflow.
func TestThePersonsWaitEndClearsTheMarkOfAMemberThatLeftTheWorkflow(t *testing.T) {
	t.Parallel()
	pool := migratedPool(t)
	seedIssue(t, pool, record.Issue{Key: "LEGION-208", Repo: "sjawhar/legion", DefaultBranch: "main", GitHubRepo: "sjawhar/legion",
		Tree: "LEGION-208", Project: "LEGION", Title: "root", Phase: phase.Implementing, Generation: 1, Status: "in_progress", Rank: "U"})
	child := record.Issue{Key: "LEGION-209", Repo: "sjawhar/legion", DefaultBranch: "main", GitHubRepo: "sjawhar/legion",
		Tree: "LEGION-208", Parent: new("LEGION-208"), Project: "LEGION", Title: "child", Phase: phase.Implementing, Generation: 1,
		Status: "in_progress", Rank: "V"}
	seedIssue(t, pool, child)
	pr := settledGreen("lint")
	pr.State, pr.Issue, pr.Repo, pr.Number, pr.Branch, pr.Base, pr.HeadSHA =
		record.PullRequestOpen, "LEGION-209", "sjawhar/legion", 43, "legion/LEGION-209", "main", conflictHead
	seedPR(t, pool, pr)
	seedPhase(t, pool, record.PhaseRow{Issue: "LEGION-209", Role: claim.RoleImplementer, Claim: "child-implement-claim", Entry: 1})
	waitsOnThePerson(t, pool)
	red := redSettlement
	red.Number = 43
	applyRefusingNothing(t, pool, readsAfter(0), red)
	if recordedPR(t, pool, "LEGION-209").HeldChecks == nil {
		t.Fatalf("the child's pull request holds no mark before it leaves the workflow: this test proves nothing without it")
	}
	child.Status = "backlog"
	seedIssue(t, pool, child)
	closesTheQuestion(t, pool, readsAfter(time.Minute))
	if held := recordedPR(t, pool, "LEGION-209").HeldChecks; held != nil {
		t.Fatalf("the pull request of the child that left the workflow keeps the mark %+v after the wait's end, want it cleared", held)
	}
}

// The end of the wait reads GitHub's merge state again only for a pull request whose decision the
// wait could have kept: a conflict confirmed at its head with no ask owed for it (resumePushes). A
// conflict whose ask the record holds, and a head with no confirmed conflict, are read by nobody.
func TestThePersonsWaitEndReadsOnlyAConflictItCouldHaveKept(t *testing.T) {
	t.Parallel()
	greenCI := &record.BaseRules{Required: []string{"ci"}}
	for _, tc := range []struct {
		name    string
		at      phase.Phase
		pr      record.PullRequest
		confirm *record.BaseRules
		want    []string
	}{
		{"a conflict that needs no merge, its notice held", phase.Implementing, settledGreen("ci"), greenCI, []string{"LEGION-208"}},
		{"a conflict whose ask the record holds", phase.Implementing, settledGreen("lint"), greenCI, []string{}},
		{"a head with no confirmed conflict", phase.Implementing, settledGreen("ci"), nil, []string{}},
	} {
		t.Run(tc.name, func(t *testing.T) {
			t.Parallel()
			pool := seedConflictIssue(t, tc.at, PhaseStatus(tc.at), tc.pr)
			waitsOnThePerson(t, pool)
			if tc.confirm != nil {
				confirmsConflict(t, pool, tc.confirm)
			}
			reads := []string{}
			engine := readsAfter(3 * conflictConfirmWait)
			engine.cfg.ReadMergeState = func(issue string) { reads = append(reads, issue) }
			engine.cfg.ReadBaseMergeStates = func(_, _ string, batch []BaseRead) {
				for _, read := range batch {
					issue := read.Issue
					if read.Once {
						issue += " once"
					}
					reads = append(reads, issue)
				}
			}
			closesTheQuestion(t, pool, engine)
			if !reflect.DeepEqual(reads, tc.want) {
				t.Fatalf("the wait's end asked reads of %v, want %v", reads, tc.want)
			}
		})
	}
}
