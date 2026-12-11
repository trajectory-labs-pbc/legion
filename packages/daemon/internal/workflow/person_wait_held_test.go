package workflow

import (
	"bytes"
	"context"
	"fmt"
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

// At the end of the wait the owed ask goes to the asked role's new launch (resumePushes), and a
// worker held for an ask sent before the wait is not held again: its hold already told it, and a
// second one would wake a released worker for a merge it knows of. On the default steps the
// implementer was asked in testing and the tester held, both delivered; with the implementer's
// launch 2 up when the question closes, the end of the wait asks the implementer once, at launch
// 2, and holds nobody.
func TestThePersonsWaitEndAsksTheNewLaunchAndHoldsNobodyAgain(t *testing.T) {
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
	want := []record.MergeForwardMessage{sentAgain(implementerAsked(phase.Testing, why), 2)}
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

// A merge forward that lands while the tree waits on a person is told to no worker that pushes and
// that the ask never reached (mergeForwardLanded). In merging the merger asks itself, and the wait
// keeps that ask unsent (record.MergeForward.Unsent), so a landing at a head someone else pushed
// would tell the merger to merge a head it was never asked about, while the wait holds its CI news.
// The record keeps the landed head, and the daemon logs the landed message it dropped. The control,
// with no question open, asks the merger at the read and tells it the landing.
func TestALandingDuringTheWaitTellsNoWorkerTheAskNeverReached(t *testing.T) {
	t.Parallel()
	ask := record.MergeForwardMessage{Role: claim.RoleMerger, Step: record.MergeForwardAsk, Head: conflictHead, Base: "main",
		Phase: phase.Merging, PullRequest: 42, Why: record.ConflictMergeNext}
	landed := ask
	landed.Step, landed.Landed = record.MergeForwardLanded, forwardHead
	for _, waits := range []bool{true, false} {
		name := "control: no question open"
		if waits {
			name = "with the question open"
		}
		t.Run(name, func(t *testing.T) {
			t.Parallel()
			pool := seedConflictIssue(t, phase.Merging, PhaseStatus(phase.Merging), settledGreen("lint"))
			if waits {
				waitsOnThePerson(t, pool)
			}
			confirmsConflict(t, pool, &record.BaseRules{Required: []string{"ci"}})
			var logged bytes.Buffer
			applyRefusingNothing(t, pool, loggingEngine(3*time.Minute, &logged), intake.PullRequestSynchronized{Repo: "sjawhar/legion",
				Number: 42, Branch: "legion/LEGION-208", Base: "main", HeadSHA: forwardHead, Before: conflictHead, Sender: "a-person"})
			want, dropped := []record.MergeForwardMessage{ask, landed}, 0
			if waits {
				want, dropped = []record.MergeForwardMessage{}, 1
			}
			if got := mergeForwardMessages(t, pool); !reflect.DeepEqual(got, want) {
				t.Errorf("merge-forward messages %+v after the head moved, want %+v", got, want)
			}
			if got := strings.Count(logged.String(), landedUntoldLine); got != dropped {
				t.Errorf("the landing logged %d dropped landed messages, want %d", got, dropped)
			}
			if mf := recordedPR(t, pool, "LEGION-208").MergeForward; mf == nil || mf.Role != claim.RoleMerger || mf.Landed != forwardHead {
				t.Fatalf("the record's merge forward = %+v, want the merger's, landed at %s", mf, forwardHead)
			}
		})
	}
}

// landedUntoldLine is the line the daemon logs for a landed message it sends no worker that the
// ask never reached (mergeForwardLanded).
const landedUntoldLine = "workflow: a landed merge forward is told to no worker its ask never reached"

// The wait's end sends the hold of the worker an owed ask keeps waiting (resumePushes,
// holdStartedWorker) even where the asked role has no live launch, so no row of the ask is queued
// and the ask stays marked never sent (record.MergeForward.Unsent). The hold tells the worker to
// wait for the landed message, so a merge that lands after the wait's end reaches that worker
// (landingReaches, record.MergeForward.HoldTold). Here the implementer's ask, carried from
// reviewing into merging, was recorded during the wait, the implementer has no claim, and the
// merger is held at the wait's end; a person's forward merge then lands. The other side: while the
// wait is still open no hold reaches the merger, and the landing is told to nobody.
func TestAWorkerHeldAtTheWaitsEndIsToldTheLanding(t *testing.T) {
	t.Parallel()
	for _, ends := range []bool{true, false} {
		name := "the wait still open: no hold, no landing"
		if ends {
			name = "held at the wait's end"
		}
		t.Run(name, func(t *testing.T) {
			t.Parallel()
			pool := seedConflictIssue(t, phase.Merging, PhaseStatus(phase.Merging), settledGreen("lint"))
			waitsOnThePerson(t, pool)
			engine := readsAfter(time.Minute)
			onStored(t, pool, engine, "LEGION-208", func(ctx context.Context, tx pgx.Tx, issue record.Issue) error {
				pr, err := engine.store.PullRequest(ctx, tx, issue.Key)
				if err != nil || pr == nil {
					return err
				}
				pr.MergeForward = &record.MergeForward{Head: conflictHead, Base: "main", Role: claim.RoleImplementer, Phase: phase.Reviewing,
					Why: record.ConflictCheckNotGreen, AskedAt: firstConflictRead, Unsent: true}
				return engine.store.PutPullRequest(ctx, tx, *pr)
			})
			want, told := 0, claim.Role("")
			if ends {
				closesTheQuestion(t, pool, readsAfter(2*time.Minute))
				want, told = 1, claim.RoleMerger
			}
			steps := func() map[record.MergeForwardStep]int {
				got := map[record.MergeForwardStep]int{}
				for _, message := range mergeForwardMessages(t, pool) {
					if message.Role == claim.RoleMerger {
						got[message.Step]++
					}
				}
				return got
			}
			if held := steps()[record.MergeForwardHold]; held != want {
				t.Fatalf("premise: the merger holds %d hold rows, want %d", held, want)
			}
			applyRefusingNothing(t, pool, readsAfter(3*time.Minute), intake.PullRequestSynchronized{Repo: "sjawhar/legion",
				Number: 42, Branch: "legion/LEGION-208", Base: "main", HeadSHA: forwardHead, Before: conflictHead, Sender: "a-person"})
			if landed := steps()[record.MergeForwardLanded]; landed != want {
				t.Fatalf("the merger holds %d landed messages after the landing, want %d: %+v", landed, want, mergeForwardMessages(t, pool))
			}
			if mf := recordedPR(t, pool, "LEGION-208").MergeForward; mf == nil || !mf.Unsent || mf.HoldTold != told || mf.Landed != forwardHead {
				t.Fatalf("the record's merge forward = %+v, want the implementer's ask still unsent, its hold told to %q, landed at %s",
					mf, told, forwardHead)
			}
		})
	}
}

// The mark of the hold names the pushing worker the hold reached (record.MergeForward.HoldTold),
// not that a hold reached somebody: a hold the wait's end sent the tester tells the merger of a
// later phase nothing, so a landing while the merger was never held is told to nobody, while the
// merger the mark names is told the landing.
func TestALandingReachesOnlyThePushingWorkerTheHoldReached(t *testing.T) {
	t.Parallel()
	for _, tc := range []struct {
		told claim.Role
		want int
	}{{claim.RoleTester, 0}, {claim.RoleMerger, 1}} {
		t.Run("the hold reached the "+string(tc.told), func(t *testing.T) {
			t.Parallel()
			pool := seedConflictIssue(t, phase.Merging, PhaseStatus(phase.Merging), settledGreen("lint"))
			waitsOnThePerson(t, pool)
			engine := readsAfter(time.Minute)
			onStored(t, pool, engine, "LEGION-208", func(ctx context.Context, tx pgx.Tx, issue record.Issue) error {
				pr, err := engine.store.PullRequest(ctx, tx, issue.Key)
				if err != nil || pr == nil {
					return err
				}
				pr.MergeForward = &record.MergeForward{Head: conflictHead, Base: "main", Role: claim.RoleImplementer, Phase: phase.Reviewing,
					Why: record.ConflictCheckNotGreen, AskedAt: firstConflictRead, Unsent: true, HoldTold: tc.told}
				return engine.store.PutPullRequest(ctx, tx, *pr)
			})
			var logged bytes.Buffer
			applyRefusingNothing(t, pool, loggingEngine(3*time.Minute, &logged), intake.PullRequestSynchronized{Repo: "sjawhar/legion",
				Number: 42, Branch: "legion/LEGION-208", Base: "main", HeadSHA: forwardHead, Before: conflictHead, Sender: "a-person"})
			landed := 0
			for _, message := range mergeForwardMessages(t, pool) {
				if message.Role == claim.RoleMerger && message.Step == record.MergeForwardLanded {
					landed++
				}
			}
			if landed != tc.want {
				t.Errorf("the merger holds %d landed messages after the landing, want %d", landed, tc.want)
			}
			if got := strings.Count(logged.String(), landedUntoldLine); got != 1-tc.want {
				t.Errorf("the landing logged %d dropped landed messages, want %d", got, 1-tc.want)
			}
		})
	}
}

// The worker-died notice of a role the merge is owed to names the worker held for it
// (owedAskClause). While the tree waits on a person, a worker that pushes was sent no hold of an
// ask never sent (holdStartedWorker), so the notice says it is held once the wait ends, which is
// when resumePushes sends the hold. An ask sent before the wait holds that worker during it, so the
// notice names it held with no condition. The case is the implementer's ask carried from reviewing
// into merging and the implementer's claim failing. The control, with no question open, names the
// merger held.
func TestTheWorkerDiedDuringTheWaitNamesTheWorkerHeldOnceItEnds(t *testing.T) {
	t.Parallel()
	for _, tc := range []struct {
		name          string
		waits, unsent bool
		held          string
	}{
		{"with the question open, the ask never sent", true, true, "; the merger is held for it once the tree no longer waits on a person"},
		{"with the question open, the ask sent before the wait", true, false, "; the merger is held for it"},
		{"control: no question open", false, false, "; the merger is held for it"},
	} {
		t.Run(tc.name, func(t *testing.T) {
			t.Parallel()
			pool := seedConflictIssue(t, phase.Merging, PhaseStatus(phase.Merging), settledGreen("lint"))
			if tc.waits {
				waitsOnThePerson(t, pool)
			}
			engine := readsAfter(time.Minute)
			onStored(t, pool, engine, "LEGION-208", func(ctx context.Context, tx pgx.Tx, issue record.Issue) error {
				pr, err := engine.store.PullRequest(ctx, tx, issue.Key)
				if err != nil || pr == nil {
					return err
				}
				pr.MergeForward = &record.MergeForward{Head: conflictHead, Base: "main", Role: claim.RoleImplementer, Phase: phase.Reviewing,
					Why: record.ConflictCheckNotGreen, AskedAt: firstConflictRead, Unsent: tc.unsent}
				return engine.store.PutPullRequest(ctx, tx, *pr)
			})
			applyRefusingNothing(t, pool, readsAfter(2*time.Minute), intake.ClaimFailed{Issue: "LEGION-208", Role: claim.RoleImplementer})
			died := noticesOfKind(t, pool, "LEGION-208", "worker-died")
			want := "the implementer does not work LEGION-208's phase merging; nothing is held. The merge of main forward onto head " +
				conflictHead + " is owed to the implementer, and its ask is sent again when the implementer starts again" + tc.held
			if len(died) != 1 || died[0].Reason != want {
				t.Fatalf("the worker-died notices are %+v, want one that reads %q", died, want)
			}
		})
	}
}

// A wait can end with no hook to tell what it held: the boot's reset of the design gates after an
// earlier release (record.ResetGatesAfterEarlierRelease) puts each row in version mode, where a spec
// open on Dispatch's verdict while its approved version is below its latest reads closed. The spec
// becomes the standing gate, so the approval request on the Verification document stops being what
// the tree waits on, and the wait ends in the reset's own statements. The held settlement's mark
// stays, and the next settlement at the pull request, or the next ready of a worker of the issue,
// tells the held role the settlement standing for the head once (tellMissedWaitEnd). The control
// keeps the wait: with no reset the tree still waits, so the settlement tells the implementer
// nothing and the mark stays.
func TestAWaitEndedByTheGateResetIsToldAtTheNextSettlementOrReady(t *testing.T) {
	t.Parallel()
	architect := treeRoleToken(t, "LEGION-208", claim.RoleArchitect)
	skipOnly := func(generation int64) intake.PullRequestChecks {
		fact := redSettlement
		fact.Generation, fact.Snapshot = generation, fmt.Sprintf("red-and-skipped-%d", generation)
		fact.CheckRuns = []record.AttemptRun{{Name: "lint", ID: 7}, skippedRun("large-pr-lanes", 8+generation)}
		return fact
	}
	for _, tc := range []struct {
		name  string
		reset bool
		next  func(t *testing.T, pool *pgxpool.Pool)
		want  []string
	}{
		{"a settlement after the reset", true, func(t *testing.T, pool *pgxpool.Pool) {
			applyRefusingNothing(t, pool, readsAfter(2*time.Minute), skipOnly(2))
		}, []string{architect, implementerToken}},
		{"a ready after the reset", true, func(t *testing.T, pool *pgxpool.Pool) {
			applyRefusingNothing(t, pool, readsAfter(2*time.Minute), implementerReady(1))
		}, []string{architect, implementerToken}},
		{"control: a settlement while the tree still waits", false, func(t *testing.T, pool *pgxpool.Pool) {
			applyRefusingNothing(t, pool, readsAfter(2*time.Minute), skipOnly(2))
		}, []string{architect}},
	} {
		t.Run(tc.name, func(t *testing.T) {
			t.Parallel()
			pool := seedConflictIssue(t, phase.Implementing, "in_progress", settledGreen("lint"))
			seedLaunch(t, pool, 1)
			seedGate(t, pool, record.DesignGate{Issue: "LEGION-208", Step: record.DesignStepSpec, ArtifactID: "spec-208", LatestVersion: 3,
				ApprovedVersion: new(2), ApprovedMark: record.EventMark{Seq: 2},
				Verdict: &record.GateVerdict{Version: 3, Current: true, Mark: record.EventMark{Seq: 4}}, ToldOpen: new(true), EverOpened: true})
			seedGate(t, pool, record.DesignGate{Issue: "LEGION-208", Step: record.DesignStepCriteria, ArtifactID: "criteria-208", LatestVersion: 1})
			seedRecord(t, pool, func(tx pgx.Tx) error {
				return record.NewStore().PutRootAsk(t.Context(), tx, record.RootAsk{Issue: "LEGION-208", Ask: "ask-criteria",
					Kind: record.AskApproval, Artifact: "criteria-208", Open: true, WaitingOn: "human", WaitingOnSeq: 5, Seq: 5})
			})
			applyRefusingNothing(t, pool, readsAfter(0), redSettlement)
			if got := checksMessages(t, pool); !reflect.DeepEqual(got, []string{architect}) {
				t.Fatalf("the checks messages went to %v while the approval request waits, want the architect's one", got)
			}
			if tc.reset {
				if _, err := pool.Exec(t.Context(), `insert into daemon_boot (project, started_at) values ('LEGION', $1)`, firstConflictRead); err != nil {
					t.Fatalf("record the earlier release's boot: %v", err)
				}
				seedRecord(t, pool, func(tx pgx.Tx) error {
					reset, err := record.ResetGatesAfterEarlierRelease(t.Context(), tx, record.NewStore(), "LEGION", readsAfter(0).cfg.Steps,
						firstConflictRead.Add(time.Minute))
					if err == nil && reset.Rows != 1 {
						err = fmt.Errorf("the reset put %d rows in version mode, want the spec's one", reset.Rows)
					}
					return err
				})
			}
			tc.next(t, pool)
			if got := checksMessages(t, pool); !reflect.DeepEqual(got, tc.want) {
				t.Fatalf("the checks messages went to %v, want %v", got, tc.want)
			}
			held := recordedPR(t, pool, "LEGION-208").HeldChecks
			if tc.reset != (held == nil) {
				t.Fatalf("the pull request's row holds the mark %+v, want it cleared only where the wait ended", held)
			}
			if !tc.reset {
				return
			}
			applyRefusingNothing(t, pool, readsAfter(3*time.Minute), skipOnly(3))
			if got := checksMessages(t, pool); !reflect.DeepEqual(got, tc.want) {
				t.Fatalf("the checks messages went to %v after a later settlement, want %v: the held settlement is told once", got, tc.want)
			}
		})
	}
}

// The re-send of a conflict notice at a launch's ready (tellConflictAgain) decides by the role the
// notice is for, as the executor's fence does (holdsNotice), never by the slot of the claim on that
// role's step, which can name another agent (record.WorkerClaim). The reviewer's notice, delivered
// to the tester's claim on the reviewer's step, is sent again to that claim's next launch while the
// tree waits on a person: the reviewer pushes nothing. The implementer's notice, delivered to the
// reviewer's claim on the implementer's step before the wait, is not sent again while the tree
// waits: the implementer pushes, and the end of the wait tells it (resumePushes).
func TestTheResendOfAConflictNoticeAtALaunchReadsTheRecipientsRole(t *testing.T) {
	t.Parallel()
	green := &record.BaseRules{Required: []string{"ci"}}
	t.Run("the reviewer's step worked by the tester's claim: sent again during the wait", func(t *testing.T) {
		t.Parallel()
		pool := seedConflictIssue(t, phase.Reviewing, PhaseStatus(phase.Reviewing), settledGreen("ci"))
		worker := agentToken(t, "tester")
		stepWorkedBy(t, pool, claim.RoleReviewer, worker, 3)
		waitsOnThePerson(t, pool)
		confirmsConflict(t, pool, green)
		conflictNoticeRowDelivered(t, pool, readsAfter(2*conflictConfirmWait))
		applyRefusingNothing(t, pool, readsAfter(3*conflictConfirmWait), intake.ClaimReady{Issue: "LEGION-208",
			Role: claim.RoleReviewer, Launch: 2})
		if notices := conflictNotices(t, pool); !reflect.DeepEqual(notices, []string{string(worker)}) {
			t.Fatalf("conflict notices to %v after the reviewer's launch 2 is ready while the tree waits on a person, want one to %s: the reviewer pushes nothing",
				notices, worker)
		}
	})
	t.Run("the implementer's step worked by the reviewer's claim: not sent again during the wait", func(t *testing.T) {
		t.Parallel()
		pool := seedConflictIssue(t, phase.Implementing, "in_progress", settledGreen("ci"))
		worker := agentToken(t, "reviewer")
		stepWorkedBy(t, pool, claim.RoleImplementer, worker, 1)
		confirmsConflict(t, pool, green)
		conflictNoticeRowDelivered(t, pool, readsAfter(2*conflictConfirmWait))
		waitsOnThePerson(t, pool)
		applyRefusingNothing(t, pool, readsAfter(3*conflictConfirmWait), implementerReady(2))
		if notices := conflictNotices(t, pool); len(notices) != 0 {
			t.Fatalf("conflict notices to %v after the implementer's launch 2 is ready while the tree waits on a person, want none: the implementer pushes",
				notices)
		}
	})
}
