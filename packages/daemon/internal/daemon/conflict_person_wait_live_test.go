//go:build e2e

// The live proof's driver for the rule that a tree waiting on a person is sent no push: while the
// tree's root holds an open question on the person's turn, the daemon asks the roles that push to
// the tree's pull requests for nothing. A push reruns the repository's CI, and nothing the person
// will decide is changed by it (workflow's PushHold). The issue stands in implementing with its
// implementer working, on a base that requires ci, and a question of the tree is opened on Dispatch
// and stays with the person. A push onto the base leaves the head conflicting; the daemon's two
// reads a minute apart confirm the conflict, and a red settlement of the head follows. The
// implementer is sent nothing: no merge-forward ask, no conflict notice and no CI message, on its
// role topic or its connection, and the record holds its ask told to no launch. The architect is
// still told the red settlement. The daemon logs each send it held, naming the question. When the
// person answers the question, the daemon asks the implementer once to merge the base forward -
// the ask the record held, sent to its live launch - and tells it the red settlement it held,
// once. The control runs the same sequence with no question and asks at the second read.
// scripts/e2e/conflict-person-wait.sh builds this driver with `-tags e2e`, owns the nats-server it
// runs against, and takes the PostgreSQL from LEGION_TEST_PG_DSN, which it starts none of.
//
// The daemon is the whole daemon, booted as conflict_no_takeover_live_test.go boots it
// (conflictLive's bootLogged), and facts enter only as production's do: Dispatch's ask events and
// GitHub's push and settlement as envelopes on the ENVOY_NOTIFICATIONS stream, and each role's
// registration, readiness and turns over the daemon's HTTP routes and worker stream. GitHub is the
// harness's REST stand-in (liveGitHub), answering the head conflicting from the moment the driver
// says so. The minute between a conflict's two reads is the daemon's own (workflow's
// conflictConfirmWait), so each run waits it out, the question's arm twice.
package daemon

import (
	"context"
	"encoding/json"
	"fmt"
	"maps"
	"slices"
	"strings"
	"testing"
	"time"

	"github.com/jackc/pgx/v5"

	"github.com/sjawhar/legion/daemon/internal/claim"
	"github.com/sjawhar/legion/daemon/internal/record"
	"github.com/sjawhar/legion/daemon/internal/testwait"
)

// The lines the daemon logs for the tree's wait on a person: one for each send it holds
// (workflow's PushHold), and one when the wait ends and the tree's pull requests are brought
// current (resumePushes).
const (
	personWaitHeldLine  = "workflow: push held, tree waits on a person"
	personWaitEndedLine = "workflow: the tree no longer waits on a person, so its pull requests are brought current"
	personWaitAskedLine = "workflow: a merge forward the person's wait held is asked at its end"
)

// personWaitHead is the head the proof drives: the issue's seeded head, which the push onto the
// base leaves conflicting. It is a commit's length, since CI's settlement names its snapshot by the
// head's first eight characters (publishSettlementOf).
const personWaitHead = "0a1b2c3d4e5f60718293a4b5c6d7e8f901234567"

// personWaitAsk is the question of the tree that waits on the person in the question's arm.
const personWaitAsk = "ask-person-wait"

// conflictPersonWaitLive is one run of the proof: the booted daemon, its log and the baseline of
// each role topic (conflictLive), and the implementer as its agent reaches the daemon.
type conflictPersonWaitLive struct {
	conflictLive
	imp *liveClaimant
	// dispatchSeq numbers the Dispatch events the driver publishes for the issue.
	dispatchSeq int64
}

// TestAPersonsWaitHoldsEveryPushLive runs the question's arm and the control, each against a
// daemon of its own.
func TestAPersonsWaitHoldsEveryPushLive(t *testing.T) {
	// Not parallel: a live proof on the one NATS server LEGION_E2E_NATS_URL names, as the other
	// conflict proofs are.
	t.Run("with the question open", func(t *testing.T) {
		r := newConflictPersonWaitLive(t)
		r.step("step1-the-tree-waits-on-the-persons-answer", r.openTheQuestion)
		r.step("step2-a-confirmed-conflict-and-a-red-settlement-send-the-implementer-nothing", r.conflictSendsNothing)
		r.step("step3-the-persons-answer-asks-the-implementer-once", r.answerAsksOnce)
	})
	t.Run("control: no question open", func(t *testing.T) {
		r := newConflictPersonWaitLive(t)
		r.step("control-a-confirmed-conflict-asks-the-implementer-at-once", r.controlAsksAtOnce)
	})
}

// newConflictPersonWaitLive boots the daemon with the issue in implementing on a base that requires
// ci and has no ci run at the head, its implementer relaunched by the boot and ready, and a session
// holding the architect's role topic.
func newConflictPersonWaitLive(t *testing.T) *conflictPersonWaitLive {
	t.Helper()
	r := &conflictPersonWaitLive{conflictLive: conflictLive{liveIssueProof: newLiveIssueProof(t, "scripts/e2e/conflict-person-wait.sh",
		conflictBase, "the issue whose tree waits on a person")}, dispatchSeq: 10}
	// Registered before the boot, so it runs after the daemon's own cleanup has stopped it: the
	// next arm creates ENVOY_NOTIFICATIONS on the same broker, and finds it empty.
	t.Cleanup(r.emptyNotifications)
	r.serveGitHub(&liveGitHub{sha: personWaitHead, also: conflictRulesFor(conflictBase, false)})
	r.seedImplementing(personWaitHead)
	r.notices.holds(string(r.token(claim.RoleArchitect)), "ses_architect")
	r.bootLogged()
	r.imp = r.claimant(claim.RoleImplementer, "ses_implementer")
	r.imp.startTurn("")
	r.note("seeded: %s implementing on pull request #%d at %s onto %s, which requires [%s], with no CI run; its implementer registered and in a turn",
		r.key, r.number, personWaitHead, conflictBase, conflictRequiredCheck)
	return r
}

// emptyNotifications deletes ENVOY_NOTIFICATIONS from the run's broker, its consumers first and
// then its messages, as testnats empties a stream (its empty says why in that order), so the next
// arm's create of the stream finds none of this arm's messages.
func (r *conflictPersonWaitLive) emptyNotifications() {
	ctx := context.Background()
	stream, err := r.js.Stream(ctx, "ENVOY_NOTIFICATIONS")
	if err != nil {
		r.t.Errorf("take ENVOY_NOTIFICATIONS to empty it: %v", err)
		return
	}
	var consumers []string
	listed := stream.ConsumerNames(ctx)
	for consumer := range listed.Name() {
		consumers = append(consumers, consumer)
	}
	for _, consumer := range consumers {
		if err := stream.DeleteConsumer(ctx, consumer); err != nil {
			r.t.Errorf("delete consumer %s of ENVOY_NOTIFICATIONS: %v", consumer, err)
		}
	}
	if err := stream.Purge(ctx); err != nil {
		r.t.Errorf("purge ENVOY_NOTIFICATIONS: %v", err)
	}
	if err := r.js.DeleteStream(ctx, "ENVOY_NOTIFICATIONS"); err != nil {
		r.t.Errorf("delete ENVOY_NOTIFICATIONS: %v", err)
	}
}

// publishAsk publishes Dispatch's ask event of the issue's question, of eventType, by actor, as
// Dispatch's event log carries it (intake's decodeDispatch reads it). Dispatch's ask.opened names
// the ask's author in its payload too, which is what the daemon reads to know the tree opened it.
func (r *conflictPersonWaitLive) publishAsk(eventType string, actor map[string]string) {
	r.t.Helper()
	r.dispatchSeq++
	payload, err := json.Marshal(map[string]any{
		"id": r.dispatchSeq, "issue_key": r.key, "project": r.cfg.Project, "seq": r.dispatchSeq, "type": eventType,
		"actor": actor, "notify": true, "created_at": time.Now().UTC().Format(time.RFC3339Nano),
		"payload": map[string]any{"id": personWaitAsk, "kind": record.AskQuestion, "author": actor},
	})
	if err != nil {
		r.t.Fatalf("encode the Dispatch %s event: %v", eventType, err)
	}
	id := r.publish("notifications.dispatch.issue."+r.key+"."+eventType, "dispatch", fmt.Sprintf("%s-%s-%d", r.key, eventType, r.dispatchSeq), string(payload))
	// A Dispatch event's processed_events row is under source dispatch, which liveProof's
	// waitProcessed, a reader of GitHub's, does not read.
	testwait.Eventually(r.t, "the daemon's processed_events row for Dispatch event "+id, func() bool {
		var taken bool
		if err := r.st.Pool().QueryRow(context.Background(),
			"select exists(select 1 from processed_events where source = 'dispatch' and event_id = $1)", id).Scan(&taken); err != nil {
			r.t.Fatalf("read the processed event %s: %v", id, err)
		}
		return taken
	})
	r.note("drove Dispatch's %s envelope of %s's question %s, actor %s %s, sequence %d", eventType, r.key, personWaitAsk, actor["kind"], actor["id"], r.dispatchSeq)
}

// rootAsk is the mirror row of the question as the daemon's record holds it.
func (r *conflictPersonWaitLive) rootAsk() *record.RootAsk {
	r.t.Helper()
	var ask *record.RootAsk
	r.write("nothing: a read of "+r.key+"'s question", func(tx pgx.Tx) (err error) {
		ask, err = r.records.RootAsk(context.Background(), tx, r.key, personWaitAsk)
		return err
	})
	return ask
}

// Step 1. The tree's architect opens a question on Dispatch, on the person's turn. The daemon
// mirrors it as a question of the tree with the person.
func (r *conflictPersonWaitLive) openTheQuestion() {
	t := r.t
	r.publishAsk("ask.opened", map[string]string{"kind": "session", "id": "ses_implementer"})
	ask := r.rootAsk()
	if ask == nil || !ask.Open || !ask.ByTree || ask.WaitingOn != "human" {
		t.Fatalf("the record holds %s's question as %+v, want it open, the tree's own and with the person", r.key, ask)
	}
	r.note("read back: the record holds %s open, asked by the tree, waiting on %s", ask.Ask, ask.WaitingOn)
}

// Step 2. A push onto the base leaves the head conflicting; the second read a minute on confirms
// the conflict on a base that requires ci, with no ci run on the head, and a red settlement of ci
// follows. The implementer is sent nothing at all, on its role topic or its connection; the
// architect's role topic takes the settlement's message; the record holds the implementer's ask,
// told to no launch, and no conflict notice; and the daemon logs a held send naming the question.
func (r *conflictPersonWaitLive) conflictSendsNothing() {
	t := r.t
	r.published(r.key)
	r.heard, r.refused = r.heardOn(r.key), r.refusalsOn(r.key)
	r.github.conflicts(true)
	r.publishBasePush()
	r.awaitLogged(conflictFirstReadLine, r.key, testwait.Remaining(t))
	r.note("drove a push onto %s; the daemon logged its first conflicting read of %s", conflictBase, personWaitHead)
	bound := testwait.Bounded(t, conflictSecondReadBound, time.Second)
	r.awaitLogged(conflictSecondReadLine, r.key, bound)
	held := r.awaitLogged(personWaitHeldLine, r.key, bound)
	if held.Attrs["ask"] != personWaitAsk {
		t.Fatalf("the daemon logged %q for %s with %v, want it to name the question %s", held.Message, r.key, held.Attrs, personWaitAsk)
	}
	r.note("read back: the second read ran, and the daemon logged %q: send %v, ask %v", held.Message, held.Attrs["send"], held.Attrs["ask"])

	r.publishSettlementOf(r.number, personWaitHead, 1, nil, []string{conflictRequiredCheck})
	r.note("drove CI's settlement of %s: %s failed", personWaitHead, conflictRequiredCheck)
	r.published(r.key)
	r.imp.silent(liveSettle)
	r.note("read back over %s: the daemon sent the implementer's connection nothing at all", liveSettle)
	heard := r.heardOn(r.key)
	if heard[claim.RoleImplementer] != r.heard[claim.RoleImplementer] {
		t.Fatalf("the implementer's role topic of %s took %d messages while the tree waits on a person, want none",
			r.key, heard[claim.RoleImplementer]-r.heard[claim.RoleImplementer])
	}
	if heard[claim.RoleArchitect] == r.heard[claim.RoleArchitect] {
		t.Fatalf("the architect's role topic of %s took nothing for the red settlement, want its checks message", r.key)
	}
	if sent := r.mergeForwardsLogged(r.key); len(sent) != 0 {
		t.Fatalf("the daemon logged %q for %s naming the %v, want no merge-forward message while the tree waits", sent[0].Message, r.key, sent[0].Attrs["role"])
	}
	if asked := r.loggedFor(conflictAskedLine, r.key); len(asked) != 0 {
		t.Fatalf("the daemon logged %q for %s with %v, want no merge forward asked while the tree waits", asked[0].Message, r.key, asked[0].Attrs)
	}
	if pr := r.pullRequestOf(r.key); pr.MergeForward == nil || pr.MergeForward.Head != personWaitHead ||
		pr.MergeForward.Role != claim.RoleImplementer || pr.MergeForward.SentLaunch != 0 || pr.ConflictNotice != nil {
		t.Fatalf("the record of #%d holds merge forward %+v and conflict notice %+v, want the implementer's ask of %s told to no launch and no notice while the tree waits",
			pr.Number, pr.MergeForward, pr.ConflictNotice, personWaitHead)
	}
	kinds := []string{}
	for _, line := range r.loggedFor(personWaitHeldLine, r.key) {
		kinds = append(kinds, fmt.Sprint(line.Attrs["send"]))
	}
	r.note("read back: the implementer's role topic took nothing, the architect's took %d, the record holds the ask told to no launch and no conflict notice, and the daemon held %v",
		heard[claim.RoleArchitect]-r.heard[claim.RoleArchitect], kinds)
}

// Step 3. The person answers the question. The daemon logs the wait's end, which asks the
// implementer once, on its own role topic, to merge the base forward - the ask the record held,
// sent to the implementer's live launch with no read first - and tells the implementer, whose CI
// message the wait held, the red settlement standing for its head, once. The implementer's role
// topic takes those two and nothing more.
func (r *conflictPersonWaitLive) answerAsksOnce() {
	t := r.t
	r.published(r.key)
	r.heard = r.heardOn(r.key)
	r.publishAsk("ask.answered", map[string]string{"kind": "user", "id": "operator"})
	ended := r.awaitLogged(personWaitEndedLine, r.key, testwait.Remaining(t))
	r.note("read back: the daemon logged %q for tree %v", ended.Message, ended.Attrs["tree"])
	bound := testwait.Bounded(t, conflictSecondReadBound, time.Second)
	asked := r.awaitLogged(personWaitAskedLine, r.key, bound)
	r.note("read back: the daemon logged %q for %s: head %v, launch %v", asked.Message, r.key, asked.Attrs["head"], asked.Attrs["launch"])
	told := r.awaitHeard(claim.RoleImplementer, 2, bound)
	time.Sleep(liveSettle)
	r.published(r.key)
	if heard := r.heardOn(r.key)[claim.RoleImplementer] - r.heard[claim.RoleImplementer]; heard != 2 {
		t.Fatalf("the implementer's role topic of %s took %d messages once the question was answered, want the held CI message and the one ask", r.key, heard)
	}
	checks, asks := 0, 0
	for _, message := range told {
		switch {
		case strings.HasPrefix(message.Message, fmt.Sprintf("Pull request #%d: CI settled at %s", r.number, personWaitHead)):
			checks++
		case strings.Contains(message.Message, personWaitHead):
			asks++
		}
		r.note("read back: on the implementer's role topic — %s", firstLine(message.Message))
	}
	if checks != 1 || asks != 1 {
		t.Fatalf("the implementer's role topic of %s took %d CI messages and %d other messages naming %s, want one of each", r.key, checks, asks, personWaitHead)
	}
	if pr := r.pullRequestOf(r.key); pr.MergeForward == nil || pr.MergeForward.Head != personWaitHead || pr.MergeForward.Role != claim.RoleImplementer ||
		pr.MergeForward.SentLaunch == 0 {
		t.Fatalf("the record of #%d holds merge forward %+v, want the implementer's ask of %s told to a launch", pr.Number, pr.MergeForward, personWaitHead)
	}
	r.note("read back over %s: the implementer's role topic took the held CI message and the one ask, and the record holds the ask", liveSettle)
}

// The control: no question is open. The push onto the base leaves the head conflicting, and the
// second read a minute on asks the implementer once, and the daemon holds nothing.
func (r *conflictPersonWaitLive) controlAsksAtOnce() {
	t := r.t
	r.published(r.key)
	r.heard, r.refused = r.heardOn(r.key), r.refusalsOn(r.key)
	r.github.conflicts(true)
	r.publishBasePush()
	bound := testwait.Bounded(t, conflictSecondReadBound, time.Second)
	asked := r.awaitLogged(conflictAskedLine, r.key, bound)
	r.note("read back: the daemon logged %q for %s: head %v, why %v", asked.Message, r.key, asked.Attrs["head"], asked.Attrs["why"])
	told := r.awaitHeard(claim.RoleImplementer, 1, bound)
	r.note("read back: one message on the implementer's role topic — %s", firstLine(told[0].Message))
	if held := r.loggedFor(personWaitHeldLine, r.key); len(held) != 0 {
		t.Fatalf("the daemon logged %q for %s with %v, want nothing held with no question open", held[0].Message, r.key, held[0].Attrs)
	}
	want := maps.Clone(r.heard)
	want[claim.RoleImplementer]++
	r.published(r.key)
	heard := r.heardOn(r.key)
	roles := slices.Sorted(maps.Keys(heard))
	for _, role := range roles {
		if role != claim.RoleArchitect && heard[role] != want[role] {
			t.Fatalf("the %s's role topic of %s took %d messages, want %d", role, r.key, heard[role], want[role])
		}
	}
	r.note("read back: the daemon held nothing, and the implementer's role topic took the one ask")
}
