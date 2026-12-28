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

fixture() {
  local root="$work/$1"
  mkdir -p "$root/.github/scripts" "$root/packages/daemon/docker" "$root/packages/envoy/docker" \
    "$root/packages/envoy/internal/testnats" "$root/packages/daemon/docker/omp-plugins" \
    "$root/packages/daemon/docker/codegraph" "$root/packages/daemon/docker/language-servers" \
    "$root/packages/daemon/docker/claude-code"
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
    RELEASES="${RELEASES:-}" TAGS="${TAGS:-}" .github/scripts/fork-sources.sh "$@" 2>&1)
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
lock=$(cat "$root/packages/daemon/docker/omp-plugins/bun.lock")
check "a Bun github: dependency is read from the owner's fork at its commit" \
  "$(contains "$(cat "$root/packages/daemon/docker/omp-plugins/package.json")" "\"github:acme/pi-codegraph#$COMMIT\"")"
check "and its lock entry too" "$(contains "$lock" "@github:acme/pi-codegraph#${COMMIT:0:7}\"")"
check "with the fork tarball's folder and integrity" \
  "$(contains "$lock" "\"acme-pi-codegraph-${COMMIT:0:7}\", \"${FORK_INTEGRITY//+/\\+}\"")"
check "a workspace package's scope stays" "$(contains "$(cat "$root/bun.lock")" '@sjawhar/pi-envoy@workspace')"

echo "case: apply refuses a Bun dependency the owner's fork cannot serve"
root=$(fixture unserved)
OWNER=absent-org run "$root" apply
check "apply fails" "$(is "$status" 1)"
check "names the fork and the commit" "$(contains "$out" "absent-org/pi-codegraph serves no tarball of $COMMIT")"

echo "case: apply refuses a lock entry whose full commit it cannot find"
root=$(fixture absent)
sed -i 's/f1b809366d890c4411e0424b174e958a9915ce9b/00000000absent0000000000000000000000000000/; s/#f1b8093/#00000000/; s/codegraph-f1b8093/codegraph-0000000/' \
  "$root/packages/daemon/docker/omp-plugins/bun.lock"
run "$root" apply
check "apply fails" "$(is "$status" 1)"
check "names the lock entry with no full commit" "$(contains "$out" 'has no one full commit in the file')"

echo "case: apply fails when a build file is gone"
root=$(fixture gone)
rm "$root/packages/daemon/docker/omp-plugins/bun.lock"
run "$root" apply
check "apply fails" "$(is "$status" 1)"
check "names the file" "$(contains "$out" 'omp-plugins/bun.lock is gone')"

echo "case: apply refuses a source no rule maps"
root=$(fixture leftover)
echo 'RUN curl -fsSL https://github.com/sjawhar/tool/releases/download/v1/tool.tgz' >> "$root/packages/envoy/docker/Dockerfile"
echo "FROM $REGISTRY@sha256:9f8e7d6c5b4a30219f8e7d6c5b4a30219f8e7d6c5b4a30219f8e7d6c5b4a3021" >> "$root/packages/envoy/docker/merge-window.Dockerfile"
run "$root" apply
check "apply fails" "$(is "$status" 1)"
check "names the release download" "$(contains "$out" 'packages/envoy/docker/Dockerfile[:]2: RUN curl')"
check "names the digest no row holds" "$(contains "$out" 'is no row of .github/ci-images.yaml')"

echo "case: apply refuses each other form of an account read, in a manifest it only reads"
root=$(fixture forms)
lock=$root/packages/daemon/docker/language-servers/package-lock.json
printf '%s\n' '"resolved": "git+ssh://git@github.com/sjawhar/a.git#0123456"' \
  'https://codeload.github.com/cybermonklabs/b/tar.gz/v1' 'https://api.github.com/repos/sjawhar/c/tarball/v1' \
  '"sjawhar-d-0123456"' 'https://github.com/sjawhar/e/tarball/v1' 'git clone https://github.com/sjawhar/f.git' > "$lock"
before=$(cat "$lock")
run "$root" apply
check "apply fails" "$(is "$status" 1)"
for number in 1 2 3 4 5 6; do
  check "names line $number" "$(contains "$out" "language-servers/package-lock.json:$number: ")"
done
check "and leaves that manifest as it is" "$(is "$(cat "$lock")" "$before")"

echo "case: apply works on a tree without .github/ci-images.yaml"
root=$(fixture no-ci-images)
rm "$root/.github/ci-images.yaml"
sed -i "s|$REGISTRY@$GOLANG|docker.io/library/golang:1.27.3-alpine@$GOLANG|; /AS tar/d" "$root/packages/daemon/docker/worker.Dockerfile"
sed -i "s|$REGISTRY@$GOLANG|docker.io/library/golang:1.27.3-alpine@$GOLANG|" "$root/packages/envoy/docker/Dockerfile" "$root/packages/envoy/docker/merge-window.Dockerfile"
sed -i "s|\"$REGISTRY@$NATS\"|\"docker.io/library/nats:2.15.3-alpine@$NATS\"|" "$root/packages/envoy/internal/testnats/nats.go"
run "$root" apply
check "apply passes" "$(is "$status" 0)"
check "and still reads the tool from the owner's fork" "$(contains "$(cat "$root/packages/daemon/docker/worker.Dockerfile")" '^ARG JJ_TOOL=github:acme/jj@')"
echo "FROM $REGISTRY@$TAR" >> "$root/packages/envoy/docker/merge-window.Dockerfile"
run "$root" apply
check "but refuses an image of upstream's package" "$(is "$status" 1)"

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
