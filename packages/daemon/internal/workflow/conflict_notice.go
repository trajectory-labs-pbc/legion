package workflow

import (
	"context"
	"time"

	"github.com/jackc/pgx/v5"

	"github.com/sjawhar/legion/daemon/internal/claim"
	"github.com/sjawhar/legion/daemon/internal/classify"
	"github.com/sjawhar/legion/daemon/internal/intake"
	"github.com/sjawhar/legion/daemon/internal/phase"
	"github.com/sjawhar/legion/daemon/internal/record"
)

func conflictNoticePayload(issue record.Issue, pr *record.PullRequest) record.ConflictDelivery {
	return record.ConflictDelivery{Generation: issue.Generation, Phase: record.StandsAt(issue),
		Repo: pr.Repo, Number: pr.Number, Head: pr.HeadSHA}
}

// conflictNoticeOf ignores an assignment once the pull request leaves its head or generation.
func conflictNoticeOf(pr *record.PullRequest, generation uint64) *record.ConflictNoticeState {
	state := pr.ConflictNotice
	if state == nil || state.Head != pr.HeadSHA || state.Generation != generation {
		return nil
	}
	return state
}

func conflictNoticeOwed(issue record.Issue, pr *record.PullRequest) bool {
	if pr == nil || pr.State != record.PullRequestOpen || !record.InWorkflow(issue) || !classify.ConflictRound(*pr) {
		return false
	}
	_, asked := record.OwedMergeForward(*pr, record.StandsAt(issue))
	return !asked
}

// tellConfirmedConflict assigns the notice and queues its first row in one transaction.
// A notice that reached its owner does not move to a different phase. A notice to a role that
// pushes to the pull request is neither assigned nor queued while the tree waits on a person
// (holdsNotice): the end of the wait reads the pull request again, and that read tells it
// (resumePushes). A notice to a role that pushes nothing, the architect or the reviewer, is told
// as ever.
func (e *Engine) tellConfirmedConflict(ctx context.Context, tx pgx.Tx, issue record.Issue, pr *record.PullRequest) error {
	if !conflictNoticeOwed(issue, pr) {
		return nil
	}
	state := conflictNoticeOf(pr, issue.Generation)
	at := record.StandsAt(issue)
	if state != nil && (state.Delivered || state.Phase == at) {
		return nil
	}
	if lingers, err := record.TreeLingers(ctx, e.store, tx, issue.Tree); err != nil || lingers {
		return err
	}
	role, owner := conflictNoticeRole(at), issue.Key
	if role == claim.RoleArchitect {
		var err error
		owner, err = e.owningArchitect(ctx, tx, issue)
		if err != nil {
			return err
		}
	}
	if held, err := holdsNotice(ctx, e.store, tx, e.pushHold(), issue, pr, at); err != nil || held {
		return err
	}
	addressed, err := e.addressRoles(ctx, tx, issue.Project, []roleRecipient{{issue: owner, role: role, row: issue.Key}},
		e.logUnnamable(ctx, "workflow: could not address a conflict notice", "pullRequest", pr.Number), nil)
	if err != nil || len(addressed) == 0 {
		return err
	}
	to := addressed[0]
	notice := conflictNoticePayload(issue, pr)
	pr.ConflictNotice = &record.ConflictNoticeState{Generation: notice.Generation, Head: notice.Head, Phase: at, Owner: to.token}
	if err := e.store.PutConflictNotice(ctx, tx, issue.Key, pr.Number, *pr.ConflictNotice); err != nil {
		return err
	}
	if queued, err := e.store.QueuedConflictNotice(ctx, tx, to.issue, to.token, notice); err != nil || queued {
		return err
	}
	return e.enqueue(ctx, tx, to.issue, record.RoleMessage{Role: string(to.token), Body: record.ConflictNotice(pr), Conflict: &notice})
}

func matchesConflictNotice(pr *record.PullRequest, notice record.ConflictDelivery, token claim.Token) bool {
	state := conflictNoticeOf(pr, notice.Generation)
	return pr.Repo == notice.Repo && pr.Number == notice.Number && pr.HeadSHA == notice.Head &&
		state != nil && state.Phase == notice.Phase && state.Owner == token
}

// ConflictNoticeAt fences a queued notice against the issue and pull request on each attempt. A
// notice to a role that pushes is not delivered while the tree waits on a person (hold), so its row
// ends undelivered; the end of the wait sends it to the launch then current (resumePushes).
func ConflictNoticeAt(ctx context.Context, records record.Store, tx pgx.Tx, hold PushHold, key string, notice record.ConflictDelivery, token claim.Token) (*record.Issue, *record.PullRequest, error) {
	issue, err := records.Issue(ctx, tx, key)
	if err != nil || issue == nil || !record.InWorkflow(*issue) || issue.Generation != notice.Generation || record.StandsAt(*issue) != notice.Phase {
		return nil, nil, err
	}
	pr, err := records.PullRequestRow(ctx, tx, key)
	if err != nil || !conflictNoticeOwed(*issue, pr) || !matchesConflictNotice(pr, notice, token) {
		return nil, nil, err
	}
	if lingers, err := record.TreeLingers(ctx, records, tx, issue.Tree); err != nil || lingers {
		return nil, nil, err
	}
	if held, err := holdsNotice(ctx, records, tx, hold, *issue, pr, notice.Phase); err != nil || held {
		return nil, nil, err
	}
	return issue, pr, nil
}

// conflictNoticeRole is the role a conflict notice of a pull request whose issue stands at at is
// for: the worker of that phase (RoleFor), or the architect where the phase has none or is the
// architect's own. The notice is addressed to the claim on that role's step (addressRoles,
// record.WorkerClaim), whose token can name another agent (`…-tester` on the reviewer's step, or
// `…-reviewer-2`), so the hold of the notice (holdsNotice) reads this role, never the token's
// slot.
func conflictNoticeRole(at phase.Phase) claim.Role {
	if role := RoleFor(at); role != "" && role != claim.RoleArchitect {
		return role
	}
	return claim.RoleArchitect
}

// holdsNotice says whether a conflict notice of pr, about the phase at it was assigned at, waits
// for the end of the tree's wait on a person (hold): a notice for a role that pushes (pushesTo of
// conflictNoticeRole) does. The first assignment (tellConfirmedConflict), the executor's fence
// (ConflictNoticeAt), the re-send at a launch (tellConflictAgain) and the end of a row
// (ConflictNoticeEnded, through tellConflictAgain) each decide by it.
func holdsNotice(ctx context.Context, records record.Store, tx pgx.Tx, hold PushHold, issue record.Issue, pr *record.PullRequest, at phase.Phase) (bool, error) {
	role := conflictNoticeRole(at)
	if !pushesTo(role) {
		return false, nil
	}
	return hold.holds(ctx, records, tx, issue, "conflict notice", "role", role, "pullRequest", pr.Number, "head", pr.HeadSHA)
}

// tellConflictAgain queues a notice for a launch that neither a pending row nor a prior
// delivery covers. The row end checks again in case ready arrived before that row ended. Nothing is
// queued to a role that pushes while the tree waits on a person (hold).
func tellConflictAgain(ctx context.Context, records record.Store, tx pgx.Tx, hold PushHold, issue record.Issue, pr *record.PullRequest,
	token claim.Token, launch uint64, now time.Time,
) error {
	notice := conflictNoticePayload(issue, pr)
	if !matchesConflictNotice(pr, notice, token) || launch <= pr.ConflictNotice.SentLaunch {
		return nil
	}
	if queued, err := records.QueuedConflictNotice(ctx, tx, issue.Key, token, notice); err != nil || queued {
		return err
	}
	if held, err := holdsNotice(ctx, records, tx, hold, issue, pr, notice.Phase); err != nil || held {
		return err
	}
	notice.SentLaunch = launch
	row, err := queuedRow(ctx, tx, records, issue.Key, record.RoleMessage{
		Role: string(token), Body: record.ConflictNotice(pr), Conflict: &notice,
	}, now)
	if err != nil {
		return err
	}
	return records.Enqueue(ctx, tx, row)
}

// conflictNoticesAtLaunch tells a launch of the claim fact names the confirmed conflicts it owns a
// notice of that no row or earlier delivery covers (tellConflictAgain). token is the claim of the
// worker on a phase worker's ready's role's step, which claimReady reads; an architect's ready
// passes none, and its claim is the architect's own token, whose row runs no step.
func (e *Engine) conflictNoticesAtLaunch(ctx context.Context, tx pgx.Tx, owner record.Issue, fact intake.ClaimReady, token claim.Token) error {
	if fact.Launch == 0 || !record.InWorkflow(owner) {
		return nil
	}
	if token == "" {
		var err error
		if token, err = stepClaim(owner, owner.Key, fact.Role); err != nil {
			return err
		}
	}
	if fact.Role != claim.RoleArchitect {
		pr, err := e.store.PullRequestRow(ctx, tx, owner.Key)
		if err != nil || !conflictNoticeOwed(owner, pr) {
			return err
		}
		if lingers, err := record.TreeLingers(ctx, e.store, tx, owner.Tree); err != nil || lingers {
			return err
		}
		return tellConflictAgain(ctx, e.store, tx, e.pushHold(), owner, pr, token, fact.Launch, e.now())
	}
	if lingers, err := record.TreeLingers(ctx, e.store, tx, owner.Tree); err != nil || lingers {
		return err
	}
	// The claim can own notices about other issues in its tree. Read their pull requests together.
	members, pulls, err := e.treePullRequests(ctx, tx, owner.Tree)
	if err != nil {
		return err
	}
	for _, issue := range members {
		if pr, ok := pulls[issue.Key]; ok && conflictNoticeOwed(issue, &pr) {
			if err := tellConflictAgain(ctx, e.store, tx, e.pushHold(), issue, &pr, token, fact.Launch, e.now()); err != nil {
				return err
			}
		}
	}
	return nil
}

// ConflictNoticeEnded records the confirmed recipient and catches a ready that arrived while
// the old row was still queued. The caller finishes the leased row under the same fact lock.
func ConflictNoticeEnded(ctx context.Context, records record.Store, tx pgx.Tx, hold PushHold, key string, notice record.ConflictDelivery,
	token claim.Token, delivered bool, told, current uint64, now time.Time,
) error {
	issue, err := records.Issue(ctx, tx, key)
	if err != nil || issue == nil || issue.Generation != notice.Generation {
		return err
	}
	pr, err := records.PullRequestRow(ctx, tx, key)
	if err != nil || pr == nil || pr.Repo != notice.Repo || pr.Number != notice.Number || pr.HeadSHA != notice.Head {
		return err
	}
	state := conflictNoticeOf(pr, notice.Generation)
	reached := launchReached(delivered, told, notice.SentLaunch)
	if state != nil && reached != 0 {
		own := matchesConflictNotice(pr, notice, token)
		switch {
		case own && reached > state.SentLaunch, !own && !state.Delivered:
			// The old owner may receive the notice while a phase move assigns a new row.
			// Only the assignment whose owner first received it remains eligible.
			pr.ConflictNotice = &record.ConflictNoticeState{Head: notice.Head, Generation: notice.Generation,
				Phase: notice.Phase, Owner: token, Delivered: true, SentLaunch: reached}
			if err := records.PutConflictNotice(ctx, tx, key, pr.Number, *pr.ConflictNotice); err != nil {
				return err
			}
		}
	}
	if current == 0 || !conflictNoticeOwed(*issue, pr) {
		return nil
	}
	if lingers, err := record.TreeLingers(ctx, records, tx, issue.Tree); err != nil || lingers {
		return err
	}
	return tellConflictAgain(ctx, records, tx, hold, *issue, pr, token, current, now)
}
