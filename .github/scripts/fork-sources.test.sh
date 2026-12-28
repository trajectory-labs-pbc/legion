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

# shellcheck source=.github/scripts/test-lib.sh
source "$script_dir/test-lib.sh"

REGISTRY=ghcr.io/cybermonklabs/legion/ci
GOLANG=sha256:3d4e5f60718293a43d4e5f60718293a43d4e5f60718293a43d4e5f60718293a4
TAR=sha256:60718293a4b5c6d760718293a4b5c6d760718293a4b5c6d760718293a4b5c6d7
NATS=sha256:0a1b2c3d4e5f60710a1b2c3d4e5f60710a1b2c3d4e5f60710a1b2c3d4e5f6071

# The stub gh: a release read answers the asset names RELEASES pairs with its repository and tag,
# as `<repo>@<tag>=<name>,<name>` words, and 404 for any other.
mkdir -p "$work/bin"
cat > "$work/bin/gh" <<'SH'
#!/usr/bin/env bash
path=${2#repos/}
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

fixture() {
  local root="$work/$1"
  mkdir -p "$root/.github/scripts" "$root/packages/daemon/docker" "$root/packages/envoy/docker" \
    "$root/packages/envoy/internal/testnats"
  ln -s "$script_dir/fork-sources.sh" "$root/.github/scripts/fork-sources.sh"
  cat > "$root/.github/ci-images.yaml" <<YAML
registry: $REGISTRY
images:
  - upstream: docker.io/library/golang:1.27.3-alpine
    tag: golang-1.27.3-alpine-3d4e5f60
    digest: $GOLANG
  - upstream: docker.io/library/nats:2.15.3-alpine@$NATS
    tag: nats-2.15.3-alpine-0a1b2c3d
    digest: $NATS
  - built: .github/tar-build/tar-build.Dockerfile
    tag: tar-build-60718293
    digest: $TAR
YAML
  cat > "$root/packages/daemon/docker/worker.Dockerfile" <<DOCKERFILE
# $REGISTRY, the copy of golang (no digest here, so a comment stays as it is)
ARG JJ_TOOL=github:sjawhar/jj@0.46.0-sami.1
ARG GH_STACK_TOOL=github:github/gh-stack@0.3.0
FROM $REGISTRY@$GOLANG AS go
FROM $REGISTRY@$TAR AS tar
RUN go build -ldflags "-X github.com/sjawhar/legion/daemon/internal/app.revision=x" ./...
LABEL org.opencontainers.image.source=https://github.com/cybermonklabs/legion
DOCKERFILE
  printf 'FROM %s@%s AS build\n' "$REGISTRY" "$GOLANG" > "$root/packages/envoy/docker/Dockerfile"
  printf 'FROM %s@%s\n' "$REGISTRY" "$GOLANG" > "$root/packages/envoy/docker/merge-window.Dockerfile"
  printf 'package testnats\n\n// HubImage: %s, the copy of nats\nconst HubImage = "%s@%s"\n' \
    "$REGISTRY" "$REGISTRY" "$NATS" > "$root/packages/envoy/internal/testnats/nats.go"
  echo "github:cybermonklabs/oh-my-pi@18.18.6-sami.1" > "$root/.omp-pin"
  echo "$root"
}

run() {
  local root=$1
  shift
  set +e
  out=$(cd "$root" && PATH="$work/bin:$PATH" GITHUB_REPOSITORY_OWNER="${OWNER:-acme}" GH_TOKEN=token \
    RELEASES="${RELEASES:-}" .github/scripts/fork-sources.sh "$@" 2>&1)
  status=$?
  set -e
}

echo "case: apply reads each source from its origin or the owner"
root=$(fixture apply)
run "$root" apply
worker=$(cat "$root/packages/daemon/docker/worker.Dockerfile")
check "apply passes" "$(is "$status" 0)"
check "a copied image is read from its origin at the row's digest" \
  "$(contains "$worker" "^FROM docker.io/library/golang:1.27.3-alpine@$GOLANG AS go$")"
check "an origin that names a digest itself keeps the row's" \
  "$(contains "$(cat "$root/packages/envoy/internal/testnats/nats.go")" "\"docker.io/library/nats:2.15.3-alpine@$NATS\"")"
check "a built image is read from the owner's package" "$(contains "$worker" "^FROM ghcr.io/acme/legion/ci@$TAR AS tar$")"
check "a tool pin is read from the owner's fork" "$(contains "$worker" '^ARG JJ_TOOL=github:acme/jj@0.46.0-sami.1$')"
check "another owner's pin stays" "$(contains "$worker" '^ARG GH_STACK_TOOL=github:github/gh-stack@0.3.0$')"
check "the Oh My Pi pin is read from the owner's fork" "$(is "$(cat "$root/.omp-pin")" 'github:acme/oh-my-pi@18.18.6-sami.1')"
check "a Go module path and a label stay" "$(contains "$worker" 'github.com/sjawhar/legion/daemon')"
check "every other build file names no package read" \
  "$(is "$(grep -c "$REGISTRY@" "$root/packages/envoy/docker/Dockerfile" "$root/packages/envoy/docker/merge-window.Dockerfile" | grep -vc ':0$')" 0)"
check "prints each source" "$(contains "$out" "^release  github:sjawhar/jj@0.46.0-sami.1 acme/jj@0.46.0-sami.1$")"

echo "case: apply refuses a source no rule maps"
root=$(fixture leftover)
echo 'RUN curl -fsSL https://github.com/sjawhar/tool/releases/download/v1/tool.tgz' >> "$root/packages/envoy/docker/Dockerfile"
echo "FROM $REGISTRY@sha256:9f8e7d6c5b4a30219f8e7d6c5b4a30219f8e7d6c5b4a30219f8e7d6c5b4a3021" >> "$root/packages/envoy/docker/merge-window.Dockerfile"
run "$root" apply
check "apply fails" "$(is "$status" 1)"
check "names the release download" "$(contains "$out" 'packages/envoy/docker/Dockerfile:2: RUN curl')"
check "names the digest no row holds" "$(contains "$out" 'is no row of .github/ci-images.yaml')"

echo "case: upstream reads its own sources"
root=$(fixture upstream)
before=$(cat "$root/packages/daemon/docker/worker.Dockerfile")
OWNER=cybermonklabs run "$root" apply
check "apply passes" "$(is "$status" 0)"
check "and changes nothing" "$(is "$(cat "$root/packages/daemon/docker/worker.Dockerfile")" "$before")"

echo "case: check reads each copy, and leaves the checkout as it is"
root=$(fixture check)
sed -i "/AS tar/d" "$root/packages/daemon/docker/worker.Dockerfile"
before=$(cat "$root/.omp-pin")
RELEASES="sjawhar/jj@v0.46.0-sami.1=jj.tgz acme/jj@v0.46.0-sami.1=jj.tgz cybermonklabs/oh-my-pi@v18.18.6-sami.1=omp.tgz,omp-mac.tgz acme/oh-my-pi@v18.18.6-sami.1=omp.tgz" \
  run "$root" check
check "a copy that lacks a file of its source fails" "$(is "$status" 1)"
check "names that release" "$(contains "$out" 'acme/oh-my-pi release v18.18.6-sami.1')"
check "but not the complete one" "$(is "$(contains "$out" 'acme/jj release')" false)"
check "the checkout is unchanged" "$(is "$(cat "$root/.omp-pin")" "$before")"

RELEASES="sjawhar/jj@v0.46.0-sami.1=jj.tgz acme/jj@v0.46.0-sami.1=jj.tgz cybermonklabs/oh-my-pi@v18.18.6-sami.1=omp.tgz acme/oh-my-pi@v18.18.6-sami.1=omp.tgz" \
  run "$root" check
check "every copy complete passes" "$(is "$status" 0)"

summary "fork-sources.sh"
