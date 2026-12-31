#!/usr/bin/env bash
# Tests for `fork-review.sh`, the steps of fork-review.yaml.
#
# Each case runs one function as the workflow does, with event payloads, model outputs and a stub
# gh written to a scratch directory.
#
# Run from anywhere: .github/scripts/fork-review.test.sh
# CI runs it in fork-review-test.yaml.
set -euo pipefail
shopt -s inherit_errexit

script_dir=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
script="$script_dir/fork-review.sh"
workflow="$script_dir/../workflows/fork-review.yaml"

# shellcheck source=bazel/sh/test-lib.sh
source "$script_dir/../../bazel/sh/test-lib.sh"

work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT

mkdir "$work/bin"
cat > "$work/bin/gh" << 'STUB'
#!/usr/bin/env bash
echo "gh $*" >> "$STUB_LOG"
cat >> "$STUB_LOG"
# A permission read answers from access-<login>, and a login with no such file is not found.
if [[ $* =~ /collaborators/([^/]+)/permission ]]; then
  [ -e "$STUB_DIR/access-${BASH_REMATCH[1]}" ] || { echo "gh: Not Found (HTTP 404)" >&2; exit 1; }
  cat "$STUB_DIR/access-${BASH_REMATCH[1]}"
  exit 0
fi
if [[ $* =~ /reviews\?per_page ]]; then
  cat "$STUB_DIR/reviews-answer"
  exit 0
fi
[ ! -e "$STUB_DIR/gh-answer" ] || cat "$STUB_DIR/gh-answer"
echo >> "$STUB_LOG"
if [ -e "$STUB_DIR/refuse-once" ]; then
  rm "$STUB_DIR/refuse-once"
  echo "gh: Unprocessable Entity (HTTP 422)" >&2
  exit 1
fi
STUB
chmod +x "$work/bin/gh"
export STUB_DIR=$work STUB_LOG=$work/gh.log PATH="$work/bin:$PATH"

# run <function> [VAR=value]...: run the function with fresh outputs; sets $status and $out.
run() {
  local function=$1
  shift
  : > "$work/output"
  : > "$work/gh.log"
  set +e
  out=$(env GITHUB_OUTPUT="$work/output" GITHUB_REPOSITORY=fork/legion "$@" "$script" "$function" < /dev/null 2>&1)
  status=$?
  set -e
}

# outvar <name>: a value the function wrote to its outputs.
outvar() { sed -n "s/^$1=//p" "$work/output"; }

# payload <author> <association> <head ref> <head repo> [state]: a pull_request_target payload.
payload() {
  jq -n --arg author "$1" --arg association "$2" --arg ref "$3" --arg repo "$4" --arg state "${5:-open}" \
    '{pull_request: {state: $state, user: {login: $author}, author_association: $association,
      head: {ref: $ref, repo: {full_name: $repo}}, base: {repo: {full_name: "fork/legion"}}}}' > "$work/event.json"
}

echo "gate"
echo admin > "$work/access-person"
echo write > "$work/access-writer"
echo read > "$work/access-outsider"
# The event shows a private member of the organization as CONTRIBUTOR.
payload person CONTRIBUTOR feat/x fork/legion
run gate GITHUB_EVENT_NAME=pull_request_target GITHUB_EVENT_PATH="$work/event.json"
check "a member's pull request is reviewed, whatever the event's association" "$(is "$status:$(outvar decision):$(outvar check)" 0:review:review)"
payload writer NONE feat/x fork/legion
run gate GITHUB_EVENT_NAME=pull_request_target GITHUB_EVENT_PATH="$work/event.json"
check "an author with write access is reviewed" "$(is "$(outvar decision)" review)"
payload 'impl[bot]' NONE feat/x fork/legion
run gate GITHUB_EVENT_NAME=pull_request_target GITHUB_EVENT_PATH="$work/event.json" REVIEW_AGENT_BOTS=$'other[bot],\n impl[bot]'
check "a named agent App's pull request from a branch here is reviewed" "$(is "$(outvar decision):$(outvar check)" review:review)"
payload 'impl[bot]' NONE feat/x impl/legion
run gate GITHUB_EVENT_NAME=pull_request_target GITHUB_EVENT_PATH="$work/event.json" REVIEW_AGENT_BOTS='impl[bot]'
check "a named agent App's pull request from another repository is refused" "$(is "$(outvar decision):$(outvar check)" "fail:not reviewed")"
payload 'impl[bot]' NONE feat/x fork/legion
run gate GITHUB_EVENT_NAME=pull_request_target GITHUB_EVENT_PATH="$work/event.json" REVIEW_AGENT_BOTS='other[bot]'
check "an App the list does not name is refused" "$(is "$(outvar decision)" fail)"
payload 'i[bot]' NONE feat/x fork/legion
run gate GITHUB_EVENT_NAME=pull_request_target GITHUB_EVENT_PATH="$work/event.json" REVIEW_AGENT_BOTS='impl[bot]'
check "a login that only matches a listed one as a pattern is refused" "$(is "$(outvar decision)" fail)"
payload outsider MEMBER feat/x outsider/legion
run gate GITHUB_EVENT_NAME=pull_request_target GITHUB_EVENT_PATH="$work/event.json"
check "an outside author's pull request is refused, under another check" "$(is "$status:$(outvar decision):$(outvar check)" "0:fail:not reviewed")"
check "the refusal says what to do" "$(contains "$(outvar reason)" 'a maintainer takes the branch')"
payload ghost MEMBER feat/x fork/legion
run gate GITHUB_EVENT_NAME=pull_request_target GITHUB_EVENT_PATH="$work/event.json"
check "an author whose access cannot be read is refused, under another check" "$(is "$status:$(outvar decision):$(contains "$(outvar reason)" 'could not be read'):$(outvar check)" "0:fail:true:not reviewed")"
payload 'legion-upstream-sync[bot]' NONE fork-sync fork/legion
run gate GITHUB_EVENT_NAME=pull_request_target GITHUB_EVENT_PATH="$work/event.json"
check "the upstream sync passes" "$(is "$status:$(outvar decision):$(outvar check)" 0:pass:review)"
payload person MEMBER fork-sync fork/legion
run gate GITHUB_EVENT_NAME=pull_request_target GITHUB_EVENT_PATH="$work/event.json"
check "a member's branch named fork-sync is reviewed" "$(is "$(outvar decision)" review)"
payload 'legion-upstream-sync[bot]' NONE fork-sync other/legion
run gate GITHUB_EVENT_NAME=pull_request_target GITHUB_EVENT_PATH="$work/event.json"
check "a fork-sync branch from another repository is refused" "$(is "$(outvar decision)" fail)"
payload person MEMBER feat/x fork/legion closed
run gate GITHUB_EVENT_NAME=pull_request_target GITHUB_EVENT_PATH="$work/event.json"
check "a closed pull request passes with no review, under another check" "$(is "$(outvar decision):$(outvar check):$(wc -c < "$work/gh.log")" "pass:not reviewed:0")"
run gate GITHUB_EVENT_NAME=pull_request GITHUB_EVENT_PATH="$work/event.json"
check "another event fails" "$(is "$status" 1)"

echo "prepare"
# A main and a pull request's head, the head with its own .claude directory and a symlink out.
git init --quiet --bare "$work/origin.git"
git init --quiet -b main "$work/main"
git -C "$work/main" -c user.name=t -c user.email=t@t commit --quiet --allow-empty -m base
git -C "$work/main" push --quiet "$work/origin.git" main
mkdir -p "$work/main/.claude/skills"
echo hello > "$work/main/a.txt"
non_ascii=$(printf 'caf\303\251.txt')
echo x > "$work/main/$non_ascii"
echo skill > "$work/main/.claude/skills/x.md"
ln -s /etc/hostname "$work/main/out"
git -C "$work/main" add -A
git -C "$work/main" -c user.name=t -c user.email=t@t commit --quiet -m change
git -C "$work/main" push --quiet "$work/origin.git" HEAD:refs/pull/7/head
pr_head=$(git -C "$work/main" rev-parse HEAD)
git clone --quiet -b main "$work/origin.git" "$work/ws/legion"
jq -n '{pull_request: {title: "Change", body: "Why."}}' > "$work/event.json"
echo write > "$work/access-a"
echo read > "$work/access-b"
echo admin > "$work/access-d"
jq -n '[{id: 1, author_association: "CONTRIBUTOR", user: {login: "a"}, body: "member"},
  {id: 2, author_association: "NONE", user: {login: "b"}, body: "outsider"},
  {id: 3, author_association: "NONE", user: {login: "github-actions[bot]"}, body: "workflow"},
  {id: 4, author_association: "MEMBER", user: {login: "c"}, body: "unreadable"},
  {id: 5, author_association: "NONE", user: {login: "b"}, body: "outsider again"},
  {id: 6, author_association: "NONE", user: {login: "d"}, body: "member, read last"}]' > "$work/gh-answer"
cd "$work/ws/legion"
run prepare PR_NUMBER=7 HEAD_SHA="$pr_head" GITHUB_WORKSPACE="$work/ws/legion" GITHUB_EVENT_PATH="$work/event.json"
cd "$script_dir"
rm "$work/gh-answer"
check "prepare writes the head beside the checkout" "$(is "$status:$(outvar dir):$(cat "$work/ws/fork-review/head/a.txt")" "0:$work/ws/fork-review:hello")"
check "the diff names a non-ASCII path unquoted" "$(is "$(grep -cxF "+++ b/$non_ascii" "$work/ws/fork-review/diff.patch")" 1)"
check "the head's .claude directory is removed" "$(is "$([ -e "$work/ws/fork-review/head/.claude" ] && echo kept)" "")"
check "a symlink in the head is a file holding its target" \
  "$(is "$([ -L "$work/ws/fork-review/head/out" ] && echo link):$(cat "$work/ws/fork-review/head/out")" ":/etc/hostname")"
check "the model reads only members' and this workflow's comments" \
  "$(is "$(jq -r .id "$work/ws/fork-review/review-comments.jsonl" | paste -sd,)" 1,3,6)"
check "the pull request's text comes from the event" "$(is "$(cat "$work/ws/fork-review/pull-request.md")" $'# Change\n\nWhy.')"
base_sha=$(git -C "$work/main" rev-parse HEAD~1)
prompt_text=$(sed -n '/^prompt<</,/^FORK_REVIEW_/p' "$work/output")
check "the prompt names the head, base, number and directory" \
  "$(is "$(contains "$prompt_text" "#7 of this repository at head \`$pr_head\`, against its merge base \`$base_sha\`"):$(contains "$prompt_text" "\`$work/ws/fork-review\`")" true:true)"
check "the prompt keeps no placeholder" "$(is "$(contains "$prompt_text" '@[A-Z_]*@')" false)"
check "the schema is one line of JSON" "$(jq -e .properties.findings <<< "$(outvar schema)" > /dev/null && echo true || echo false)"
# prepare_at <head>: run prepare again for pull request 7 at the head.
prepare_at() {
  rm -rf "$work/ws/fork-review"
  git -C "$work/ws/legion" worktree prune
  cd "$work/ws/legion"
  run prepare PR_NUMBER=7 HEAD_SHA="$1" GITHUB_WORKSPACE="$work/ws/legion" GITHUB_EVENT_PATH="$work/event.json"
  cd "$script_dir"
}
prepare_at "$base_sha"
check "a head the pull request moved past is not reviewed" "$(is "$status:$(contains "$out" 'moved past')" 1:true)"
prompt_paths=$(grep -oE '`(packages|skills)/[^`]+`' "$script_dir/../fork-review/prompt.md" | tr -d '`' | sort -u)
missing=$(for p in $prompt_paths; do [ -e "$script_dir/../../$p" ] || echo "absent:$p"; done)
check "each rule file the prompt names is on main" "$(is "$(wc -l <<< "$prompt_paths"):$missing" 3:)"

echo "decide"
mkdir "$work/cwd"
# reviews <login:commit:verdict>...: the pull request's reviews, oldest first, as one page.
reviews() {
  local item login commit verdict
  for item in "$@"; do
    IFS=: read -r login commit verdict <<< "$item"
    jq -n --arg l "$login" --arg c "$commit" --arg v "$verdict" '{user: {login: $l}, commit_id: $c, body: "Verdict: \($v) at \($c)\n\nSummary."}'
  done | jq -s . > "$work/reviews-answer"
}
echo '{"action": "edited", "changes": {"title": {"from": "x"}}}' > "$work/edit.json"
echo '{"action": "edited", "changes": {"base": {"ref": {"from": "other"}}}}' > "$work/retarget.json"
decide() {
  run decide PR_NUMBER=7 HEAD_SHA=abc GATE_DECISION="${1:-review}" GATE_REASON=member EVENT_ACTION="${2:-edited}" GITHUB_EVENT_PATH="$work/${3:-edit}.json"
}
bot='github-actions[bot]'
decide fail
check "the gate's refusal stands" "$(is "$status:$(outvar decision):$(wc -c < "$work/gh.log")" 0:fail:0)"
decide review synchronize
check "a push is reviewed, with no lookup" "$(is "$(outvar decision):$(wc -c < "$work/gh.log")" review:0)"
reviews
decide
check "an edit with no review at the head is reviewed" "$(is "$status:$(outvar decision)" 0:review)"
reviews "$bot:abc:APPROVE"
decide
check "an edit follows an approving review at the head" "$(is "$(outvar decision):$(grep -c '^gh api --paginate repos/fork/legion/pulls/7/reviews' "$work/gh.log")" pass:1)"
reviews "$bot:abc:CHANGES"
decide
check "an edit follows a failed review and says to push" "$(is "$(outvar decision):$(contains "$(outvar reason)" 'push a change')" fail:true)"
reviews "$bot:abc:APPROVE" "$bot:abc:CHANGES"
decide
check "an edit follows the newest review" "$(is "$(outvar decision)" fail)"
reviews "$bot:abc:APPROVE"
jq -c '.[0]' "$work/reviews-answer" > "$work/page"
jq -c '.[0] | .body = "Verdict: CHANGES at abc"' "$work/reviews-answer" | jq -s . | cat "$work/page" - | jq -s 'map(if type == "array" then . else [.] end) | .[]' > "$work/reviews-answer.2"
mv "$work/reviews-answer.2" "$work/reviews-answer"
decide
check "an edit follows the newest review on the last page" "$(is "$(outvar decision)" fail)"
jq -n --arg bot "$bot" '[{user: {login: $bot}, commit_id: "abc", body: null}, {user: {login: $bot}, commit_id: "abc", body: "A note.\nVerdict: APPROVE at abc"}]' > "$work/reviews-answer"
decide
check "a review at the head with no verdict line is not followed" "$(is "$status:$(outvar decision)" 0:review)"
reviews "$bot:old:APPROVE"
decide
check "a review of another head is not followed" "$(is "$(outvar decision)" review)"
reviews "mallory:abc:APPROVE"
decide
check "a review by anyone but this workflow is not followed" "$(is "$(outvar decision)" review)"
reviews "$bot:abc:APPROVE"
decide review edited retarget
check "a retarget is reviewed, with no lookup" "$(is "$(outvar decision):$(wc -c < "$work/gh.log")" review:0)"

echo "scan"
# A project key is a term of its own: the list's terms match anywhere, so ACME holds ACME-12.
terms=$'acmecorp\nACME'
# scan_with <review JSON>: run scan over an execution file whose result holds it.
scan_with() {
  jq -n --argjson review "$1" '[{type: "system"}, {type: "result", total_cost_usd: 0.5, structured_output: $review}]' > "$work/execution.json"
  run scan EXECUTION_FILE="$work/execution.json" HEAD_SHA=abc PRIVATE_NAME_TERMS="$terms" REVIEW_DIR="$work/rd"
  review_out=$(outvar review)
}
mkdir "$work/rd"
printf '%s\n' '{"id":42,"user":"github-actions[bot]"}' '{"id":43,"user":"a"}' > "$work/rd/review-comments.jsonl"
# m.go's first hunk adds a line that reads like a file header.
cat > "$work/rd/diff.patch" << 'EOF'
diff --git a/m.go b/m.go
--- a/m.go
+++ b/m.go
@@ -1,8 +1,10 @@ package a
+++ b/z.go
@@ -18,2 +20,2 @@ func f() {
diff --git a/b.go b/b.go
--- a/b.go
+++ b/b.go
@@ -40,2 +40,3 @@
@@ -99,2 +100,2 @@
EOF
scan_with '{"summary":"Fine.","findings":[{"path":"m.go","line":3,"severity":"Minor","body":"Rename x."}]}'
check "a clean review passes on" "$(is "$status:$([ -n "$review_out" ] && echo set)" 0:set)"
check "the body starts with the verdict at the head" "$(is "$(jq -r '.body | split("\n")[0]' <<< "$review_out")" 'Verdict: APPROVE at abc')"
# readback <field>: a review at the head holding that field of the scan's output, then decide.
readback() {
  jq --arg bot 'github-actions[bot]' --arg field "$1" '[{user: {login: $bot}, commit_id: "abc", body: .[$field]}]' <<< "$review_out" > "$work/reviews-answer"
  decide
}
readback body
check "an edit reads the posted approval back as a pass" "$(is "$(outvar decision)" pass)"
check "a Minor finding is a line of the body, not a thread" \
  "$(is "$(jq -r '.comments | length' <<< "$review_out"):$(contains "$(jq -r .body <<< "$review_out")" 'Minor\*\* `m.go:3`')" 0:true)"
scan_with '{"summary":"Fine.","findings":[{"path":"m.go","line":3,"severity":"Medium","body":"The error is dropped."}]}'
check "the folded body carries the finding that has a thread" "$(contains "$(jq -r .folded <<< "$review_out")" 'Medium\*\* `m.go:3`: The error is dropped.')"
check "a Medium finding keeps the verdict APPROVE" "$(is "$(jq -r .verdict <<< "$review_out")" APPROVE)"
check "the folded body, which fails the check, says CHANGES" "$(is "$(jq -r '.folded | split("\n")[0]' <<< "$review_out")" 'Verdict: CHANGES at abc')"
readback folded
check "an edit reads a posted folded review back as a failure" "$(is "$(outvar decision)" fail)"
check "a new Medium finding opens a thread on its line" \
  "$(is "$(jq -c '.comments[0] | [.path, .line, .side]' <<< "$review_out")" '["m.go",3,"RIGHT"]')"
scan_with '{"summary":"Bad.","findings":[{"path":"m.go","line":3,"severity":"High","body":"The token leaks."}]}'
check "a High finding makes the verdict CHANGES and opens a thread" \
  "$(is "$(jq -r '"\(.verdict):\(.comments | length)"' <<< "$review_out")" CHANGES:1)"
scan_with '{"summary":"Still.","findings":[{"path":"m.go","line":3,"severity":"High","body":"Still dropped.","earlier_comment_id":42}]}'
check "a finding an earlier comment raised opens no second thread" \
  "$(is "$(jq -r '.comments | length' <<< "$review_out"):$(contains "$(jq -r .body <<< "$review_out")" 'still stands, comment 42')" 0:true)"
scan_with '{"summary":"Still.","findings":[{"path":"m.go","line":3,"severity":"Medium","body":"x","earlier_comment_id":43},{"path":"m.go","line":4,"severity":"Medium","body":"y","earlier_comment_id":99}]}'
check "an id that names no comment of this workflow opens a thread" "$(is "$(jq -r '.comments | length' <<< "$review_out")" 2)"
scan_with '{"summary":"Fine.","findings":[{"path":"b.go","line":60,"severity":"Medium","body":"x"},{"path":"m.go","line":21,"severity":"Medium","body":"y"}]}'
check "a finding on a line no hunk shows opens its thread on the nearest hunk line" \
  "$(is "$(jq -c '.comments[0] | [.line, .body]' <<< "$review_out")" '[42,"**Medium** (line 60, which the diff does not show): x"]')"
check "a line in a later hunk keeps its line after a line that reads like a header" "$(is "$(jq -r '.comments[1].line' <<< "$review_out")" 21)"
scan_with '{"summary":"Fine.","findings":[{"path":"c.go","line":5,"severity":"Medium","body":"x"}]}'
check "a finding on a file the diff does not change keeps its line" "$(is "$(jq -c '.comments[0] | [.path, .line]' <<< "$review_out")" '["c.go",5]')"
scan_with '{"summary":"Made by acmecorp.","findings":[]}'
check "a private term withholds the review" "$(is "$status:$review_out" 1:)"
check "the refusal prints no term" "$(is "$(contains "$out" acmecorp)" false)"
scan_with '{"summary":"Fine.","findings":[{"path":"m.go","line":1,"severity":"Minor","body":"See ACME-12."}]}'
check "a private issue key withholds the review" "$(is "$status:$review_out" 1:)"
# The token fixtures are put together at run time, so this file holds no token-shaped text.
jwt_part() { printf 'ey%s' "J$1"; }
scan_with "{\"summary\":\"Token $(jwt_part hbGciOiJSUzI1NiJ9).$(jwt_part zdWIiOiJyZXBvOmZvcmsifQ).sig\",\"findings\":[]}"
check "a JSON web token withholds the review" "$(is "$status:$review_out" 1:)"
scan_with "{\"summary\":\"Token $(printf 'sk-%s-oat01-abcdefghijkl' ant)\",\"findings\":[]}"
check "an Anthropic token withholds the review" "$(is "$status:$review_out" 1:)"
scan_with '{"summary":"?","findings":"none"}'
check "an answer outside the schema fails" "$(is "$status:$(outvar review)" 1:)"
scan_with '{"summary":"?","findings":[{"path":"m.go","line":1,"severity":"Critical","body":"x"}]}'
check "a severity outside the schema fails" "$(is "$status:$(outvar review)" 1:)"
scan_with null
check "a session with no review fails" "$(is "$status:$(outvar review)" 1:)"
run scan EXECUTION_FILE="$work/missing.json" HEAD_SHA=abc PRIVATE_NAME_TERMS="$terms"
check "no execution file fails" "$(is "$status" 1)"

echo "post"
cd "$work/cwd"
approve='{"verdict":"APPROVE","body":"Verdict: APPROVE at abc","folded":"Verdict: APPROVE at abc","comments":[]}'
changes='{"verdict":"CHANGES","body":"Verdict: CHANGES at abc","folded":"Verdict: CHANGES at abc folded m.go:3","comments":[{"path":"m.go","line":3,"side":"RIGHT","body":"x"}]}'
run post DECISION=pass REASON=sync
check "a pass posts nothing and passes" "$(is "$status:$(wc -c < "$work/gh.log")" 0:0)"
run post DECISION=fail REASON='not a member'
check "a refusal posts nothing and fails" "$(is "$status:$(wc -c < "$work/gh.log")" 1:0)"
run post DECISION= MODEL_RESULT=failure
check "a model job that decided nothing fails" "$(is "$status" 1)"
run post DECISION=review MODEL_RESULT=failure PR_NUMBER=7 HEAD_SHA=abc
check "a failed or withheld review posts nothing and fails" "$(is "$status:$(wc -c < "$work/gh.log")" 1:0)"
run post DECISION=review MODEL_RESULT=success REVIEW="$approve" PR_NUMBER=7 HEAD_SHA=abc
check "an APPROVE posts one COMMENT review at the head and passes" \
  "$(is "$status:$(grep -c '^gh api -X POST repos/fork/legion/pulls/7/reviews' "$work/gh.log"):$(contains "$(cat "$work/gh.log")" '"commit_id":"abc","event":"COMMENT"')" 0:1:true)"
run post DECISION=review MODEL_RESULT=success REVIEW="$changes" PR_NUMBER=7 HEAD_SHA=abc
check "a CHANGES posts its review and fails" "$(is "$status:$(grep -c '^gh api' "$work/gh.log")" 1:1)"
medium=$(jq -c '.verdict = "APPROVE"' <<< "$changes")
touch "$work/refuse-once"
run post DECISION=review MODEL_RESULT=success REVIEW="$medium" PR_NUMBER=7 HEAD_SHA=abc
check "a refused inline comment is posted in the folded body and fails" \
  "$(is "$status:$(grep -c '^gh api' "$work/gh.log"):$(contains "$(tail -n 2 "$work/gh.log")" '"body":"Verdict: CHANGES at abc folded m.go:3"}')" 1:2:true)"
cd "$script_dir"

echo "workflow"
wf=$(< "$workflow")
check "the action prints no transcript" "$(is "$(contains "$wf" "show_full_output: 'false'"):$(contains "$wf" "display_report: 'false'")" true:true)"
check "no other workflow can call this one" "$(is "$(contains "$wf" 'workflow_call:')" false)"
check "the workflow runs main's copy, not the pull request's" \
  "$(is "$(contains "$wf" '^  pull_request_target:'):$(contains "$wf" '^  pull_request:')" true:false)"
check "the review job runs whatever the model job did" "$(contains "$wf" 'if: \${{ !cancelled() }}')"
check "a pull request retargeted to main is reviewed" "$(contains "$wf" 'types: \[opened, synchronize, reopened, edited\]')"
check "an edit waits for the review in flight" "$(contains "$wf" "cancel-in-progress: .{{ github.event.action != 'edited' }}")"
check "the model runs only when decide says review" \
  "$(is "$(grep -c "if: steps.decide.outputs.decision == 'review'" "$workflow")" 3)"
check "neither job reads or writes the Actions cache" "$(is "$(contains "$wf" 'actions/cache'):$(grep -c '^    cache-mode: none$' "$workflow")" false:2)"
check "the review job's check name comes from the gate, and is not review without it" \
  "$(is "$(contains "$wf" "name: .{{ needs.model.outputs.check || 'not reviewed' }}"):$(contains "$wf" "check: .{{ steps.gate.outputs.check }}")" true:true)"
check "the agent App list comes from a repository variable" "$(contains "$wf" 'REVIEW_AGENT_BOTS: .{{ vars.REVIEW_AGENT_BOTS }}')"
check "the model has no shell, no skill and cannot write" "$(contains "$wf" '--disallowedTools "Bash,Skill,Edit,Write,')"
check "the model reads only the two directories it is given" \
  "$(is "$(contains "$wf" 'allowedTools "Agent,Read(/[$][{][{] github.workspace [}][}]/[*][*]),Read(/[$][{][{] steps.prepare.outputs.dir [}][}]/[*][*])"'):$(contains "$wf" 'Read,Grep')" true:false)"
check "the model's review never passes through env" "$(is "$(contains "$wf" 'outputs.structured_output')" false)"

summary "fork-review.sh"
