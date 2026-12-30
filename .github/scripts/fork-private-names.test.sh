#!/usr/bin/env bash
# Tests for what this fork adds to upstream's leak scan: check-pr-text.sh masks links to the pull
# request's own repository, and check-private-names.sh refuses a `key:` line in its term list. The
# fixtures are check-private-names-test-lib.sh's.
#
# Run from anywhere: .github/scripts/fork-private-names.test.sh
set -euo pipefail
shopt -s inherit_errexit
# No tracing: a traced run would print the placeholder terms the library sets.
set +x

# shellcheck source=.github/scripts/check-private-names-test-lib.sh
source "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/check-private-names-test-lib.sh"

# as_repository <owner/name>: the cases after it run as that repository, whose git remote is the
# library's own.
as_repository() {
  PR_TEXT_TEST_REPO=$1
  mkdir -p "$work/remote/${1%/*}"
  ln -s "$pr_remote" "$work/remote/$1"
}

echo "case: a link to the pull request's own repository, whose owner names the company"
as_repository "$company-$labs-pbc/legion"
own="https://github.com/$PR_TEXT_TEST_REPO"
write_pr_text "fix(dispatch): keep the inbox order" "Follows $own/pull/5." "fix: keep the order"
items 301 "Show more details: [alert]($own/security/code-scanning/76)" \
  302 "$(printf 'See %s/pull/26 and https://github.com/%s/LEGION.\n' "$own" "$company_proper-Labs-PBC")" \
  > "$work/review-comments.1"
run_pr_text
check "passes, in any case" "$(is "$status" 0)"

for leak in "https://github.com/$company-$labs-pbc/legion-smoke/pull/1" \
  "https://github.com/$company-$labs-pbc/legion%2Dsmoke/pull/1" \
  "https://github.com/$company-$labs-pbc/other/pull/1" "$own/tree/$company-$labs-fix" \
  "$PR_TEXT_TEST_REPO with no link"; do
  clean_pr
  items 301 "See $leak." > "$work/review-comments.1"
  run_pr_text
  check "still refuses: ${leak//$company/<company>}" "$(is "$status" 1)"
  check "naming the review comment" "$(contains "$out" 'review-comment:301:1: names the company')"
done

run_pr_text "fix(dispatch): see $own/pull/5" "Refs LEGION-7" "fix: keep the order"
check "a title with the link is still refused, since it becomes main's subject" "$(is "$status" 1)"
check "naming the title" "$(contains "$out" 'title:1: names the company')"

as_repository "$company-$labs-pbc/my.repo"
clean_pr
items 301 "See https://github.com/$company-$labs-pbc/my.repo/pull/1." > "$work/review-comments.1"
run_pr_text
check "a dot in the name is the name's own" "$(is "$status" 0)"
clean_pr
items 301 "See https://github.com/$company-$labs-pbc/myXrepo/pull/1." > "$work/review-comments.1"
run_pr_text
check "and matches no other character" "$(is "$status" 1)"
unset PR_TEXT_TEST_REPO

echo "case: a key: line in the list fails before it scans, and prints no term"
root=$(fixture terms-key-line)
printf 'Ask the %s team.\n' "${planted^}" > "$root/docs/notes.md"
run_check_as merge_group "$(printf '%s\nkey:WIDGETS\n' "$planted_terms")" "$root"
check "a key: line: exits 2" "$(is "$status" 2)"
check "says no rule reads a key: line" \
  "$(contains "$out" '^::error::check-private-names: PRIVATE_NAME_TERMS holds a key: line')"
check "reports no finding, having scanned nothing" "$(is "$(contains "$out" 'names a term')" false)"
check "prints no spelling of the term" "$(is "$(names_planted "$out")" false)"

finish_self_log
summary "the fork's leak-scan rules"
