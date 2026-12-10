package workflow

import (
	"context"
	"log/slog"
	"slices"

	"github.com/jackc/pgx/v5"

	"github.com/sjawhar/legion/daemon/internal/claim"
	"github.com/sjawhar/legion/daemon/internal/classify"
	"github.com/sjawhar/legion/daemon/internal/phase"
	"github.com/sjawhar/legion/daemon/internal/record"
	"github.com/sjawhar/legion/daemon/internal/store"
	"github.com/sjawhar/legion/daemon/internal/supervise"
)

// pushHeldLine is the line logged for each send PushHold holds.
const pushHeldLine = "workflow: push held, tree waits on a person"

// PushHold is the rule that holds the daemon's sends to the roles that push to a tree's pull
// requests while the tree waits on a person: a merge-forward ask, a conflict notice, a CI message
// and a CI settlement's wake. Each push reruns the repository's CI, and a tree that waits on a
// person's answer is not changed by a push. A role that pushes nothing (pushesTo) is told and woken
// as ever while the tree waits.
//
// A tree waits on a person while its root holds an open question of the tree on the person's turn,
// or an approval request of the document the root's standing gate is on, on the person's turn:
// the wait admission starts a root on (waitSubject). A root does not wait for this rule in the
// awaiting_person phase alone: an architect that asks a question and goes on working leaves the
// tree waiting on the answer. When the wait ends, resumePushes brings each pull request of the
// tree current once.
//
// Steps are the deployment's gated steps (Config.Steps), and Log is where a held send is logged.
// The workflow holds one for its engine (Engine.pushHold), and the daemon's executor one of its own
// for the rows it fences on delivery (MergeForwardAt, ConflictNoticeAt).
type PushHold struct {
	Steps []record.DesignStep
	Log   *slog.Logger
}

// pushHold is the engine's PushHold.
func (e *Engine) pushHold() PushHold { return PushHold{Steps: e.cfg.Steps, Log: e.log} }

// pushesTo says whether role pushes to its issue's pull request, which is whom PushHold holds a
// send to. Every role of an issue but two shares its workspace and pushes its branch
// (prompts/go/worker-common.md): the planner its commits, the implementer its work, the tester its
// red tests, the merger a merge of the base forward, and a step role of the deployment, which
// composes that same part. The two are the architect, which works no branch, and the reviewer,
// which creates no commit and pushes nothing (prompts/roles/reviewer.md).
func pushesTo(role claim.Role) bool {
	return role != claim.RoleArchitect && role != claim.RoleReviewer
}

// holds says whether issue's tree waits on a person. Where it does, it logs on the commit of tx
// one pushHeldLine that names send, attributes and what the tree waits on (the question, or the
// document and version of the approval request).
func (h PushHold) holds(ctx context.Context, records record.Store, tx pgx.Tx, issue record.Issue, send string, attributes ...any) (bool, error) {
	waiting, waits, err := treeWait(ctx, records, tx, h.Steps, issue.Tree)
	if err != nil || !waits {
		return false, err
	}
	log := h.Log
	if log == nil {
		log = slog.Default()
	}
	args := append([]any{"issue", issue.Key, "tree", issue.Tree, "send", send}, attributes...)
	args = append(args, waitAttributes(waiting)...)
	store.OnCommit(ctx, func() { log.Info(pushHeldLine, args...) })
	return true, nil
}

// treeWait is what tree waits on a person for, and whether it does (waitSubject), as the record
// holds the root's asks and gates in tx. A tree with no ask on the person's turn waits on nothing,
// whatever its gates (withHuman reads a gate's approval request as one of those asks), so its
// gates are not read.
func treeWait(ctx context.Context, records record.Store, tx pgx.Tx, steps []record.DesignStep, tree string) (record.Awaiting, bool, error) {
	asks, err := records.RootAsks(ctx, tx, []string{tree})
	if err != nil || !slices.ContainsFunc(asks[tree], record.RootAsk.WithHuman) {
		return record.Awaiting{}, false, err
	}
	gates, err := records.GatesOf(ctx, tx, tree)
	if err != nil {
		return record.Awaiting{}, false, err
	}
	waiting, waits := waitSubject(asks[tree], steps, gates, record.EventMark{})
	return waiting, waits, nil
}

// waitAttributes names what a tree waits on: the approval request's document and version, or the
// question.
func waitAttributes(waiting record.Awaiting) []any {
	if waiting.GateVersion != 0 {
		return []any{"artifact", waiting.Artifact, "version", waiting.GateVersion}
	}
	return []any{"ask", waiting.Ask}
}

// askEndsWait says whether writing after over before, the mirror row of one of root's asks as the
// record holds it in tx, ends root's tree's wait on a person: the tree waits with before and does
// not with after. Only a row that was with the person can end the wait. It answers what the wait
// was on.
func (e *Engine) askEndsWait(ctx context.Context, tx pgx.Tx, root record.Issue, before, after record.RootAsk) (record.Awaiting, bool, error) {
	if !before.WithHuman() {
		return record.Awaiting{}, false, nil
	}
	gates, err := e.store.GatesOf(ctx, tx, root.Key)
	if err != nil {
		return record.Awaiting{}, false, err
	}
	read, err := e.store.RootAsks(ctx, tx, []string{root.Key})
	if err != nil {
		return record.Awaiting{}, false, err
	}
	asks := read[root.Key]
	waited, waits := waitSubject(asks, e.cfg.Steps, gates, record.EventMark{})
	if !waits {
		return record.Awaiting{}, false, nil
	}
	asks = slices.Clone(asks)
	for i := range asks {
		if asks[i].Ask == after.Ask {
			asks[i] = after
		}
	}
	_, still := waitSubject(asks, e.cfg.Steps, gates, record.EventMark{})
	return waited, !still, nil
}

// gateEndsWait says whether writing gates over before, the gates of issue key, ends its tree's
// wait on a person: key is a tree root whose tree waits with before and does not with gates. It
// answers the root and what the wait was on. The wait is tested on the asks first, so a gate write
// that ends no wait, as almost every one is, reads no issue.
func (e *Engine) gateEndsWait(ctx context.Context, tx pgx.Tx, key string, before, gates map[record.DesignStep]record.DesignGate) (*record.Issue, record.Awaiting, bool, error) {
	asks, err := e.store.RootAsks(ctx, tx, []string{key})
	if err != nil {
		return nil, record.Awaiting{}, false, err
	}
	waited, waits := waitSubject(asks[key], e.cfg.Steps, before, record.EventMark{})
	if !waits {
		return nil, record.Awaiting{}, false, nil
	}
	if _, still := waitSubject(asks[key], e.cfg.Steps, gates, record.EventMark{}); still {
		return nil, record.Awaiting{}, false, nil
	}
	root, err := e.store.Issue(ctx, tx, key)
	if err != nil || root == nil || !claim.IsTreeRoot(root.Key, root.Tree) {
		return nil, record.Awaiting{}, false, err
	}
	return root, waited, true, nil
}

// resumePushes brings each open pull request of root's tree current once, now that the tree no
// longer waits on a person (waited names what it waited on). The record's merge-forward ask still
// owed, which the wait recorded told to no launch (mergeForward), is sent to the asked role's
// current launch, by the rule a launch's ready sends it by (askAgain), with the hold of the phase's
// worker it keeps waiting (holdStartedWorker), and a conflict notice assigned and not yet delivered
// is sent to its owner's current launch (tellConflictAgain): the wait held each of them, and no
// ready comes for a launch already up. Each role whose CI message the wait held is told the
// settlement the wait held where it still stands for the head (tellHeldChecks), and the wait's
// mark is cleared on every member's pull request, whether or not anyone is told: a member that
// left the workflow, a pull request that is no longer open, an issue awaiting its children and a
// tree that lingers are told nothing, and keep no mark a later wait would read as its own.
//
// GitHub's merge state is read again only for a pull request whose decision the wait could have
// kept: a conflict confirmed at its head (classify.ConflictRound) with no ask owed for it, which is
// a conflict notice the wait held from a role that pushes (tellConfirmedConflict). The read decides
// on it as any read does (mergeability). An issue in merging is read once rather than by a ladder
// (classify.MergeStateReadOnce), in its base's batch (Config.ReadBaseMergeStates), as a base push
// reads it; any other is read by Config.ReadMergeState. A tree that lingers resumes nothing but
// the clearing.
func (e *Engine) resumePushes(ctx context.Context, tx pgx.Tx, root record.Issue, waited record.Awaiting) error {
	lingers, err := record.TreeLingers(ctx, e.store, tx, root.Tree)
	if err != nil {
		return err
	}
	members, pulls, err := e.treePullRequests(ctx, tx, root.Tree)
	if err != nil {
		return err
	}
	if err := e.clearLeftMarks(ctx, tx, members); err != nil {
		return err
	}
	hold := e.pushHold()
	brought, read, ladder := []string{}, []string{}, []string{}
	type base struct{ repo, branch string }
	once := map[base][]BaseRead{}
	for _, issue := range members {
		pr, ok := pulls[issue.Key]
		if !ok {
			continue
		}
		if lingers || pr.State != record.PullRequestOpen {
			if _, err := e.clearHeldChecks(ctx, tx, &pr); err != nil {
				return err
			}
			continue
		}
		brought = append(brought, issue.Key)
		asked, owed := record.OwedMergeForward(pr, record.StandsAt(issue))
		if owed {
			// The ask goes to the claim of the worker on the asked role's step (record.WorkerClaim),
			// as a launch's ready sends it (askAgainAtLaunch), read once for the ask and the hold.
			workers, err := e.workersOf(ctx, tx, issue)
			if err != nil {
				return err
			}
			token, err := workers.of(asked.Asked())
			if err != nil {
				return err
			}
			launch, err := e.tokenLaunch(ctx, tx, token)
			if err != nil {
				return err
			}
			sent, err := askAgain(ctx, e.store, tx, hold, issue, asked.Asked(), token, launch, e.now(), &workers)
			if err != nil {
				return err
			}
			// The wait held the hold of a worker that pushes for an ask never sent (holdStartedWorker),
			// so that hold goes out now. A worker held for an ask sent before the wait already holds
			// it, and the reviewer, which pushes nothing, was held as the ask was recorded
			// (mergeForward): a second hold would wake a released worker for a merge it knows of.
			if worker, holds := heldWorker(issue, pr); holds && asked.Unsent && pushesTo(worker) {
				if err := e.holdStartedWorker(ctx, tx, issue, &pr, &workers); err != nil {
					return err
				}
			}
			if sent != nil {
				e.logOnCommit(ctx, "workflow: a merge forward the person's wait held is asked at its end", "issue", issue.Key,
					"tree", issue.Tree, "role", asked.Asked(), "phase", record.StandsAt(issue), "pullRequest", pr.Number,
					"head", asked.Head, "launch", launch)
			}
		}
		if state := conflictNoticeOf(&pr, issue.Generation); state != nil && !state.Delivered && conflictNoticeOwed(issue, &pr) {
			launch, err := e.tokenLaunch(ctx, tx, state.Owner)
			if err != nil {
				return err
			}
			if err := tellConflictAgain(ctx, e.store, tx, hold, issue, &pr, state.Owner, launch, e.now()); err != nil {
				return err
			}
		}
		if issue.Phase == phase.AwaitingChildren {
			if _, err := e.clearHeldChecks(ctx, tx, &pr); err != nil {
				return err
			}
		} else if err := e.tellHeldChecks(ctx, tx, issue, &pr); err != nil {
			return err
		}
		if owed || !classify.ConflictRound(pr) {
			continue
		}
		read = append(read, issue.Key)
		if classify.MergeStateReadOnce(issue) {
			at := base{pr.Repo, pr.Base}
			once[at] = append(once[at], BaseRead{Issue: issue.Key, Once: true})
		} else {
			ladder = append(ladder, issue.Key)
		}
	}
	if lingers {
		return nil
	}
	if len(read) > 0 {
		store.OnCommit(ctx, func() {
			if e.cfg.ReadMergeState != nil {
				for _, key := range ladder {
					e.cfg.ReadMergeState(key)
				}
			}
			if e.cfg.ReadBaseMergeStates != nil {
				for at, reads := range once {
					e.cfg.ReadBaseMergeStates(at.repo, at.branch, reads)
				}
			}
		})
	}
	e.logOnCommit(ctx, "workflow: the tree no longer waits on a person, so its pull requests are brought current",
		append([]any{"issue", root.Key, "tree", root.Tree, "pullRequests", brought, "read", read}, waitAttributes(waited)...)...)
	return nil
}

// treePullRequests is the issues of tree and the pull request of each one in the workflow
// (record.InWorkflow), read together: a member out of the workflow has no entry.
func (e *Engine) treePullRequests(ctx context.Context, tx pgx.Tx, tree string) ([]record.Issue, map[string]record.PullRequest, error) {
	members, err := e.store.TreeIssues(ctx, tx, tree)
	if err != nil {
		return nil, nil, err
	}
	keys := make([]string, 0, len(members))
	for _, issue := range members {
		if record.InWorkflow(issue) {
			keys = append(keys, issue.Key)
		}
	}
	pulls, err := e.store.PullRequestsOf(ctx, tx, keys)
	if err != nil {
		return nil, nil, err
	}
	return members, pulls, nil
}

// clearLeftMarks clears the wait's mark (markHeldChecks) of the pull request of each of members
// out of the workflow (record.InWorkflow), which treePullRequests reads none of: a member that left
// the workflow during the wait keeps no mark a later wait would read as its own. It reads the
// pull requests of those members alone, in one query, and none where every member is in the
// workflow.
func (e *Engine) clearLeftMarks(ctx context.Context, tx pgx.Tx, members []record.Issue) error {
	var left []string
	for _, issue := range members {
		if !record.InWorkflow(issue) {
			left = append(left, issue.Key)
		}
	}
	pulls, err := e.store.PullRequestsOf(ctx, tx, left)
	if err != nil {
		return err
	}
	for _, pr := range pulls {
		if _, err := e.clearHeldChecks(ctx, tx, &pr); err != nil {
			return err
		}
	}
	return nil
}

// tellMissedWaitEnd tells a held settlement whose wait ended where no hook saw it end. The ends
// resumePushes runs on are the person's close of the question (mirrorAsk) and a gate's move that
// ends an approval wait (putGateTold). Others end it in statements that call nothing: the boot's
// reset of the design gates after an earlier release (record.ResetGatesAfterEarlierRelease), whose
// version mode can read a spec closed that read open on Dispatch's verdict, so an approval request
// of a later step's document no longer counts, and a restart with a changed list of gated steps
// (Config.Steps), which changes the standing gate. Where pr carries the wait's mark
// (PullRequest.HeldChecks) and issue's tree no longer waits on a person (treeWait), the held roles
// are told the settlement standing for the head (tellHeldChecks), as the wait's end would have
// told them. The next settlement at pr calls it before that settlement applies, and so does the
// ready of a worker that pushes; every other end still runs resumePushes. A mark of a pull request
// that is not open, of an issue out of the workflow or awaiting its children, or of a tree that
// lingers is cleared, telling nobody. A tree that still waits keeps its mark.
func (e *Engine) tellMissedWaitEnd(ctx context.Context, tx pgx.Tx, issue record.Issue, pr *record.PullRequest) error {
	if pr == nil || pr.HeldChecks == nil {
		return nil
	}
	if _, waits, err := treeWait(ctx, e.store, tx, e.cfg.Steps, issue.Tree); err != nil || waits {
		return err
	}
	lingers, err := record.TreeLingers(ctx, e.store, tx, issue.Tree)
	if err != nil {
		return err
	}
	if lingers || pr.State != record.PullRequestOpen || !record.InWorkflow(issue) || issue.Phase == phase.AwaitingChildren {
		_, err := e.clearHeldChecks(ctx, tx, pr)
		return err
	}
	e.logOnCommit(ctx, "workflow: a held settlement whose wait ended unseen is told", "issue", issue.Key, "tree", issue.Tree,
		"pullRequest", pr.Number, "head", pr.HeldChecks.Head)
	return e.tellHeldChecks(ctx, tx, issue, pr)
}

// tellMissedWaitEndAt is tellMissedWaitEnd for the pull request number of repo, which a settlement
// names, and the issue it belongs to.
func (e *Engine) tellMissedWaitEndAt(ctx context.Context, tx pgx.Tx, repo string, number int) error {
	pr, err := e.pullRequest(ctx, tx, repo, number)
	if err != nil || pr == nil || pr.HeldChecks == nil {
		return err
	}
	issue, err := e.store.Issue(ctx, tx, pr.Issue)
	if err != nil || issue == nil {
		return err
	}
	return e.tellMissedWaitEnd(ctx, tx, *issue, pr)
}

// tokenLaunch is the launch of the claim of token as the claim store holds it
// (record.RoleClaim.Launch), 0 where the claim failed or retired or the store holds none: no
// launch to tell, so the ready of the claim's next launch tells it.
func (e *Engine) tokenLaunch(ctx context.Context, tx pgx.Tx, token claim.Token) (uint64, error) {
	held, err := e.store.RoleClaims(ctx, tx, []claim.Token{token})
	if err != nil {
		return 0, err
	}
	if held := held[token]; held != nil && !supervise.FailedOrRetired(held.State) {
		return held.Launch, nil
	}
	return 0, nil
}

// withdrawalOwed says whether the withdrawal of asked is told to the implementer: a row of the ask
// was queued (record.MergeForward.Unsent false), so the implementer may hold it and must be told
// that the merge is no longer its work. An ask the tree's wait on a person kept from ever being
// queued reached nobody, so its withdrawal is recorded and told to no one, and no role that pushes
// is woken to hear of a request it never received. A record with no mark, as an older release
// wrote it, reads as sent.
func withdrawalOwed(asked *record.MergeForward) bool {
	return asked == nil || !asked.Unsent
}

// markAskSent clears the mark of an ask no row of which was ever queued
// (record.MergeForward.Unsent) once queueAsk has queued the first row of it: from then on the role
// may hold the ask, so a withdrawal of it is told (withdrawalOwed). It is one of the four writes of
// a pull request that bypass putPullRequest (pullrequest.go): it records what reached the ask and
// changes the merge forward alone. It writes through store, as queueAsk must.
func markAskSent(ctx context.Context, store record.Store, tx pgx.Tx, pr record.PullRequest) error {
	if pr.MergeForward != nil && pr.MergeForward.Unsent {
		// The caller's copy can be the row alone (askAgain reads record.Store.PullRequestRow), which
		// no write may keep, so the mark is cleared on the record of the same branch read whole.
		whole, err := store.PullRequestOnBranch(ctx, tx, pr.Issue, pr.Branch)
		if err != nil {
			return err
		}
		if whole != nil && whole.MergeForward != nil && whole.MergeForward.Unsent {
			sent := *whole.MergeForward
			sent.Unsent = false
			whole.MergeForward = &sent
			if err := store.PutPullRequest(ctx, tx, *whole); err != nil {
				return err
			}
		}
	}
	return nil
}

// heldUntilTheWaitEnds is what the worker-died notice adds to the worker it names held for the
// merge owed (owedAskClause): while the tree waits on a person (treeWait), a worker that pushes
// was sent no hold of an ask no row of which was ever queued (asked.Unsent, holdStartedWorker),
// though the record's rule reads it as held (heldWorker), so the clause says it is held once the
// wait ends, which is when resumePushes sends the hold. It is "" for a worker that pushes nothing,
// for an ask sent before the wait, which holds the worker during it, and for a tree that waits on
// nobody.
func (e *Engine) heldUntilTheWaitEnds(ctx context.Context, tx pgx.Tx, issue record.Issue, asked record.MergeForward, worker claim.Role) (string, error) {
	if !asked.Unsent || !pushesTo(worker) {
		return "", nil
	}
	_, waits, err := treeWait(ctx, e.store, tx, e.cfg.Steps, issue.Tree)
	if err != nil {
		return "", err
	}
	if waits {
		return " once the tree no longer waits on a person", nil
	}
	return "", nil
}

// landingReaches says whether the landed message of pr's merge forward, at the phase at its issue
// stands at, goes to worker (mergeForwardLanded). A worker that pushes is told no landing of an ask
// the record marks never sent (record.MergeForward.Unsent) unless the record marks the hold of the
// ask reached that worker (record.MergeForward.HoldTold, markHoldTold): the tree waited on a person
// when the ask was made, so neither the ask nor the hold reached it (mergeForward), and a landing
// at a head someone else pushed would ask it to go on at, or to merge, a head it never heard of
// while the wait holds its CI news. A worker the wait's end held is waiting for exactly that
// landing, even where no row of the ask was queued because the asked role had no live launch. The
// mark names the worker, so a hold that reached the tester tells the merger of a later phase
// nothing. The record keeps the landed head all the same, and the daemon logs the landed message
// it drops. The worker learns the new head from its settlement, which the wait holds until its end
// (tellHeldChecks).
func (e *Engine) landingReaches(ctx context.Context, issue record.Issue, pr *record.PullRequest, worker claim.Role, at phase.Phase) bool {
	asked := pr.MergeForward
	if asked.Unsent && pushesTo(worker) && asked.HoldTold != worker {
		e.logOnCommit(ctx, "workflow: a landed merge forward is told to no worker its ask never reached", "issue", issue.Key,
			"tree", issue.Tree, "role", worker, "phase", at, "pullRequest", pr.Number, "head", asked.Head, "landed", pr.HeadSHA)
		return false
	}
	return true
}

// markHoldTold records on the record's ask of pr that its hold reached worker, a worker that
// pushes (record.MergeForward.HoldTold), where no row of the ask was ever queued
// (record.MergeForward.Unsent): the wait's end holds that worker even where the asked role has no
// live launch (resumePushes, holdStartedWorker), and the hold tells it to wait for the landed
// message, which landingReaches then sends it. Unsent stays as it is, since it decides whether a
// withdrawal goes to the asked role, which still never got the ask (withdrawalOwed). The mark is
// decided on the record of pr's branch read whole, since the caller's copy can be the row alone
// (holdSentWorker reads record.Store.PullRequestRow) or older than a write of the ask in this fact
// (resumePushes' markAskSent), and the caller's copy takes the mark too. A new ask is recorded
// without it (mergeForward), so the mark goes with the ask it is of.
func (e *Engine) markHoldTold(ctx context.Context, tx pgx.Tx, pr *record.PullRequest, worker claim.Role) error {
	if pr.MergeForward == nil || !pr.MergeForward.Unsent || !pushesTo(worker) {
		return nil
	}
	whole, err := e.store.PullRequestOnBranch(ctx, tx, pr.Issue, pr.Branch)
	if err != nil || whole == nil || whole.MergeForward == nil {
		return err
	}
	asked := *whole.MergeForward
	if !asked.Unsent || asked.Head != pr.MergeForward.Head || asked.HoldTold == worker {
		return nil
	}
	asked.HoldTold = worker
	whole.MergeForward = &asked
	if err := e.putPullRequest(ctx, tx, *whole); err != nil {
		return err
	}
	mark := *pr.MergeForward
	mark.HoldTold = worker
	pr.MergeForward = &mark
	return nil
}

// queuedAskHeld is why a queued row of a merge-forward ask that the executor's rule otherwise
// delivers (MergeForwardAt) is not delivered: the tree waits on a person (hold), so a row of it
// queued before the wait began ends undelivered, and its end sends nothing again
// (MergeForwardAskEnded), since the end of the wait sends the ask to the launch then current
// (resumePushes). It is "" while the tree waits on nobody.
func queuedAskHeld(ctx context.Context, store record.Store, tx pgx.Tx, hold PushHold, issue record.Issue, number int, role claim.Role, head string) (string, error) {
	held, err := hold.holds(ctx, store, tx, issue, "queued merge-forward ask", "role", role, "pullRequest", number, "head", head)
	if err != nil {
		return "", err
	}
	if held {
		return "the issue's tree waits on a person", nil
	}
	return "", nil
}
