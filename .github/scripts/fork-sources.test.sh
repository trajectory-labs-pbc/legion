#!/usr/bin/env bash
# Tests for fork-sources.sh: each case builds a small tree under a temporary directory, links the
# real script into it, and runs it there. A stub gh answers the release reads; nothing reaches the
# network.
#
# Run from anywhere: .github/scripts/fork-sources.test.sh
set -euo pipefail
shopt -s inherit_errexit

script_dir=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT

# shellcheck source=bazel/sh/test-lib.sh
source "$script_dir/../../bazel/sh/test-lib.sh"

# The stub gh: a release read answers the asset names RELEASES pairs with its repository and tag,
# as `<repo>@<tag>=<name>,<name>` words; a tag read answers the commit TAGS pairs with it, as
# `<repo>@<tag>=<commit>` words; any other read is a 404.
mkdir -p "$work/bin"
cat > "$work/bin/gh" <<'SH'
#!/usr/bin/env bash
path=${2#repos/}
if [[ $path == */git/ref/tags/* ]]; then
  for entry in ${TAGS:-}; do
    if [ "${entry%%=*}" = "${path%%/git/ref/tags/*}@${path##*/git/ref/tags/}" ]; then
      echo "${entry#*=}"
      exit 0
    fi
  done
  echo "gh: Not Found (HTTP 404)" >&2
  exit 1
fi
repo=${path%%/releases/tags/*}
tag=${path##*/releases/tags/}
for entry in ${RELEASES:-}; do
  if [ "${entry%%=*}" = "$repo@$tag" ]; then
    names=${entry#*=}
    printf '["%s"]\n' "${names//,/\",\"}"
    exit 0
  fi
done
echo "gh: Not Found (HTTP 404)" >&2
exit 1
SH
chmod +x "$work/bin/gh"

# The stub curl: a tarball of any commit is the URL itself, so the integrity names what was read;
# a URL with "absent" in it fails as GitHub's 404 does.
cat > "$work/bin/curl" <<'SH'
#!/usr/bin/env bash
url=${*: -1}
if [[ $url == *absent* ]]; then
  echo "curl: (22) The requested URL returned error: 404" >&2
  exit 22
fi
printf '%s' "$url"
SH
chmod +x "$work/bin/curl"
COMMIT=f1b809366d890c4411e0424b174e958a9915ce9b
FORK_INTEGRITY=sha512-$(printf '%s' "https://codeload.github.com/acme/pi-codegraph/legacy.tar.gz/$COMMIT" | openssl dgst -sha512 -binary | base64 -w0)

OFFICIAL_NATS=docker.io/library/nats:2.15.4@sha256:$(printf 'a%.0s' {1..64})

fixture() {
  local root="$work/$1"
  mkdir -p "$root/.github/scripts" "$root/packages/daemon/docker" "$root/packages/envoy/docker" \
    "$root/bazel/images" "$root/packages/daemon/docker/omp-plugins" \
    "$root/packages/daemon/docker/codegraph" "$root/packages/daemon/docker/language-servers" \
    "$root/packages/daemon/docker/claude-code" "$root/packages/envoy/internal/testnats" \
    "$root/packages/tl-dispatch/docker" "$root/packages/ui" "$root/packages/daemon/docker/claude-code-acp"
  cat > "$root/packages/envoy/internal/testnats/nats.go" <<GO
import "github.com/sjawhar/envoy/clock"

const Image = "$OFFICIAL_NATS"

const HubImage = "ghcr.io/cybermonklabs/legion/ci:nats-hub-sha-0123@sha256:$(printf 'b%.0s' {1..64})"
GO
  printf '{ "dependencies": { "@bopstack/pi-codegraph": "github:sjawhar/pi-codegraph#%s" } }\n' "$COMMIT" \
    > "$root/packages/daemon/docker/omp-plugins/package.json"
  cat > "$root/packages/daemon/docker/omp-plugins/bun.lock" <<LOCK
{
  "workspaces": { "": { "dependencies": { "@bopstack/pi-codegraph": "github:sjawhar/pi-codegraph#$COMMIT" } } },
  "packages": {
    "@bopstack/pi-codegraph": ["@bopstack/pi-codegraph@github:sjawhar/pi-codegraph#${COMMIT:0:7}", {}, "sjawhar-pi-codegraph-${COMMIT:0:7}", "sha512-o50fJLQ4FwXESVfpjB6HoiblmUm0V8qnuCX9ZTHTbIJQ2+XFa9uCu9ir0mZXmYprdYl405S0bP1hQTzMPCKPsA=="],
  }
}
LOCK
  echo '{ "packages": { "@sjawhar/pi-envoy": ["@sjawhar/pi-envoy@workspace:packages/pi-envoy"] } }' > "$root/bun.lock"
  echo '{}' > "$root/packages/daemon/docker/codegraph/bun.lock"
  echo '{}' > "$root/packages/daemon/docker/language-servers/package-lock.json"
  echo '{}' > "$root/packages/daemon/docker/claude-code/package-lock.json"
  echo '{}' > "$root/packages/daemon/docker/claude-code-acp/package-lock.json"
  echo '{}' > "$root/packages/tl-dispatch/bun.lock"
  echo '{}' > "$root/packages/ui/bun.lock"
  echo 'FROM envoy' > "$root/packages/tl-dispatch/docker/Dockerfile"
  ln -s "$script_dir/fork-sources.sh" "$root/.github/scripts/fork-sources.sh"
  cat > "$root/packages/daemon/docker/worker.Dockerfile" <<DOCKERFILE
ARG JJ_TOOL=github:sjawhar/jj@0.46.0-sami.1
ARG GH_STACK_TOOL=github:github/gh-stack@0.3.0
FROM docker.io/library/golang:1.27.3-alpine AS go
RUN go build -ldflags "-X github.com/sjawhar/legion/daemon/internal/app.revision=x" ./...
LABEL org.opencontainers.image.source=https://github.com/cybermonklabs/legion
DOCKERFILE
  echo 'FROM docker.io/library/golang:1.27.3-alpine AS build' > "$root/packages/envoy/docker/Dockerfile"
  echo '    "JJ_TOOL": "github:sjawhar/jj@0.46.0-sami.1",' > "$root/bazel/images/worker_notice_sources.bzl"
  echo "github:cybermonklabs/oh-my-pi@18.18.6-sami.1" > "$root/.omp-pin"
  echo "$root"
}

run() {
  local root=$1
  shift
  set +e
  out=$(cd "$root" && PATH="$work/bin:$PATH" GITHUB_REPOSITORY_OWNER="${OWNER:-acme}" GH_TOKEN=token \
    RELEASES="${RELEASES:-}" TAGS="${TAGS:-}" .github/scripts/fork-sources.sh "$@" 2>&1)
  status=$?
  set -e
}

echo "case: apply reads each source from its origin or the owner"
root=$(fixture apply)
run "$root" apply worker
worker=$(cat "$root/packages/daemon/docker/worker.Dockerfile")
check "apply passes" "$(is "$status" 0)"
check "a tool pin is read from the owner's fork" "$(contains "$worker" '^ARG JJ_TOOL=github:acme/jj@0.46.0-sami.1$')"
check "and its licence from the same fork" \
  "$(contains "$(cat "$root/bazel/images/worker_notice_sources.bzl")" '"github:acme/jj@0.46.0-sami.1"')"
check "another owner's pin stays" "$(contains "$worker" '^ARG GH_STACK_TOOL=github:github/gh-stack@0.3.0$')"
check "the Oh My Pi pin is read from the owner's fork" "$(is "$(cat "$root/.omp-pin")" 'github:acme/oh-my-pi@18.18.6-sami.1')"
check "a Go module path and a label stay" "$(contains "$worker" 'github.com/sjawhar/legion/daemon')"
check "prints each source" "$(contains "$out" "^release  github:sjawhar/jj@0.46.0-sami.1 acme/jj@0.46.0-sami.1$")"
lock=$(cat "$root/packages/daemon/docker/omp-plugins/bun.lock")
check "a Bun github: dependency is read from the owner's fork at its commit" \
  "$(contains "$(cat "$root/packages/daemon/docker/omp-plugins/package.json")" "\"github:acme/pi-codegraph#$COMMIT\"")"
check "and its lock entry too" "$(contains "$lock" "@github:acme/pi-codegraph#${COMMIT:0:7}\"")"
check "with the fork tarball's folder and integrity" \
  "$(contains "$lock" "\"acme-pi-codegraph-${COMMIT:0:7}\", \"${FORK_INTEGRITY//+/\\+}\"")"
run "$root" apply envoy
nats=$(cat "$root/packages/envoy/internal/testnats/nats.go")
check "the smoke test's NATS server is the official image" "$(contains "$nats" "^const HubImage = \"$OFFICIAL_NATS\"$")"
check "and its imports stay" "$(contains "$nats" 'github.com/sjawhar/envoy/clock')"
check "prints the image" "$(contains "$out" "^image    $OFFICIAL_NATS$")"
check "a workspace package's scope stays" "$(contains "$(cat "$root/bun.lock")" '@sjawhar/pi-envoy@workspace')"

echo "case: apply reads one image's sources alone"
root=$(fixture one)
lock=$root/packages/daemon/docker/omp-plugins/bun.lock
before=$(cat "$lock")
echo '"git+ssh://git@github.com/sjawhar/a.git#0123456"' > "$root/packages/daemon/docker/codegraph/bun.lock"
OWNER=absent-org run "$root" apply envoy
check "a worker source does not fail the envoy image" "$(is "$status" 0)"
check "it prints the envoy image's sources alone" "$(is "$out" "image    $OFFICIAL_NATS")"
check "and leaves the worker's files" "$(is "$(cat "$lock")" "$before")"
echo '{}' > "$root/packages/daemon/docker/codegraph/bun.lock"
echo '"git+ssh://git@github.com/sjawhar/a.git#0123456"' > "$root/packages/tl-dispatch/bun.lock"
run "$root" apply worker
check "an envoy source does not fail the worker image" "$(is "$status" 0)"
run "$root" apply envoy
check "but fails the envoy image" "$(is "$status" 1)"
check "and is named" "$(contains "$out" 'packages/tl-dispatch/bun.lock:1: ')"
run "$root" apply
check "apply with no image is refused" "$(is "$status" 2)"

echo "case: apply refuses a Bun dependency the owner's fork cannot serve"
root=$(fixture unserved)
OWNER=absent-org run "$root" apply worker
check "apply fails" "$(is "$status" 1)"
check "names the fork and the commit" "$(contains "$out" "absent-org/pi-codegraph serves no tarball of $COMMIT")"

echo "case: apply refuses a lock entry whose full commit it cannot find"
root=$(fixture absent)
sed -i 's/f1b809366d890c4411e0424b174e958a9915ce9b/00000000absent0000000000000000000000000000/; s/#f1b8093/#00000000/; s/codegraph-f1b8093/codegraph-0000000/' \
  "$root/packages/daemon/docker/omp-plugins/bun.lock"
run "$root" apply worker
check "apply fails" "$(is "$status" 1)"
check "names the lock entry with no full commit" "$(contains "$out" 'has no one full commit in the file')"

echo "case: apply fails when a build file is gone"
root=$(fixture gone)
rm "$root/packages/daemon/docker/omp-plugins/bun.lock"
run "$root" apply worker
check "apply fails" "$(is "$status" 1)"
check "names the file" "$(contains "$out" 'omp-plugins/bun.lock is gone')"

echo "case: apply refuses a source no rule maps"
root=$(fixture leftover)
echo 'RUN curl -fsSL https://github.com/sjawhar/tool/releases/download/v1/tool.tgz' >> "$root/packages/envoy/docker/Dockerfile"
run "$root" apply envoy
check "apply fails" "$(is "$status" 1)"
check "names the release download" "$(contains "$out" 'packages/envoy/docker/Dockerfile[:]2: RUN curl')"

echo "case: apply refuses the hub image when the file names no official image"
root=$(fixture unofficial)
sed -i 's|docker.io/library/nats|docker.io/other/nats|' "$root/packages/envoy/internal/testnats/nats.go"
run "$root" apply envoy
check "apply fails" "$(is "$status" 1)"
check "names the hub image" "$(contains "$out" 'testnats/nats.go:[0-9]*: const HubImage')"

echo "case: apply refuses each other form of an account read, in a manifest it only reads"
root=$(fixture forms)
lock=$root/packages/daemon/docker/language-servers/package-lock.json
printf '%s\n' '"resolved": "git+ssh://git@github.com/sjawhar/a.git#0123456"' \
  'https://codeload.github.com/cybermonklabs/b/tar.gz/v1' 'https://api.github.com/repos/sjawhar/c/tarball/v1' \
  '"sjawhar-d-0123456"' 'https://github.com/sjawhar/e/tarball/v1' 'git clone https://github.com/sjawhar/f.git' > "$lock"
before=$(cat "$lock")
run "$root" apply worker
check "apply fails" "$(is "$status" 1)"
for number in 1 2 3 4 5 6; do
  check "names line $number" "$(contains "$out" "language-servers/package-lock.json:$number: ")"
done
check "and leaves that manifest as it is" "$(is "$(cat "$lock")" "$before")"

echo "case: upstream reads its own sources"
root=$(fixture upstream)
before=$(cat "$root/packages/daemon/docker/worker.Dockerfile")
OWNER=cybermonklabs run "$root" apply worker
check "apply passes" "$(is "$status" 0)"
check "and changes nothing" "$(is "$(cat "$root/packages/daemon/docker/worker.Dockerfile")" "$before")"

echo "case: check reads each copy, and leaves the checkout as it is"
root=$(fixture check)
before=$(cat "$root/.omp-pin")
RELEASES="sjawhar/jj@v0.46.0-sami.1=jj.tgz acme/jj@v0.46.0-sami.1=jj.tgz cybermonklabs/oh-my-pi@v18.18.6-sami.1=omp.tgz,omp-mac.tgz acme/oh-my-pi@v18.18.6-sami.1=omp.tgz" \
  run "$root" check
check "a copy that lacks a file of its source fails" "$(is "$status" 1)"
check "names that release" "$(contains "$out" 'acme/oh-my-pi release v18.18.6-sami.1')"
check "but not the complete one" "$(is "$(contains "$out" 'acme/jj release')" false)"
check "the checkout is unchanged" "$(is "$(cat "$root/.omp-pin")" "$before")"

RELEASES="sjawhar/jj@v0.46.0-sami.1=jj.tgz acme/jj@v0.46.0-sami.1=jj.tgz cybermonklabs/oh-my-pi@v18.18.6-sami.1=omp.tgz acme/oh-my-pi@v18.18.6-sami.1=omp.tgz" \
  run "$root" check
check "a fork that lacks the commit's tag fails" "$(is "$status" 1)"
check "names the tag" "$(contains "$out" "acme/pi-codegraph tag commit-$COMMIT: run fork-sources.sh copy")"

TAGS="acme/pi-codegraph@commit-$COMMIT=0000000000000000000000000000000000000000" \
  RELEASES="sjawhar/jj@v0.46.0-sami.1=jj.tgz acme/jj@v0.46.0-sami.1=jj.tgz cybermonklabs/oh-my-pi@v18.18.6-sami.1=omp.tgz acme/oh-my-pi@v18.18.6-sami.1=omp.tgz" \
  run "$root" check
check "a tag on another commit fails" "$(is "$status" 1)"

TAGS="acme/pi-codegraph@commit-$COMMIT=$COMMIT" \
  RELEASES="sjawhar/jj@v0.46.0-sami.1=jj.tgz acme/jj@v0.46.0-sami.1=jj.tgz cybermonklabs/oh-my-pi@v18.18.6-sami.1=omp.tgz acme/oh-my-pi@v18.18.6-sami.1=omp.tgz" \
  run "$root" check
check "every copy complete passes" "$(is "$status" 0)"

summary "fork-sources.sh"
