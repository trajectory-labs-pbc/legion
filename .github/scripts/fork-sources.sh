#!/usr/bin/env bash
# A fork's release images read no build source from a person's account. Upstream's build files name
# two such accounts, so the fork's image builds run `apply` on their checkout first; the tree stays
# upstream's, and a sync merges as it would without it.
#
#   fork-sources.sh apply worker|envoy
#                           rewrites the files that image's build reads in this checkout, and prints
#                           each source
#   fork-sources.sh check   applies to a scratch copy, then checks that each copy it reads exists
#   fork-sources.sh copy    copies each missing tool release and commit tag into the owner's fork
#                           (write access)
#
# The rules, for a repository whose owner is not one of those accounts (upstream is left as it is):
#   * a `github:<account>/<repo>@<version>` tool pin is read from <owner>/<repo>, the owner's fork,
#     whose release v<version> must hold the source release's files (the Dockerfile checks each
#     archive's sha256, and reads licences at the tag);
#   * a Bun dependency github:<account>/<repo>#<commit> is read from the owner's fork at the same
#     commit; Bun's integrity is the sha512 of GitHub's tarball, whose top folder names the owner,
#     so the lock entry gets the fork tarball's folder and integrity (the commit pins the files);
#     GitHub serves any commit of the fork network from the fork's URL, so the fork must hold the
#     commit itself, under the tag commit-<commit>, to keep it when the source repository goes;
#   * the NATS server the envoy image's smoke test starts (testnats.HubImage, upstream's own build)
#     is the official image testnats.Image names: the fork's deployments run the official server;
#   * any other read of those accounts left in a build file fails the script, naming the line.
# `check` needs GH_TOKEN.
# A Go module replaced to an account's fork (packages/envoy/go.mod) is read through
# proxy.golang.org and pinned by go.sum, and stays as it is.
set -euo pipefail

cd "$(dirname "$0")/../.."
exec python3 -I - "$@" <<'PY'
import base64
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
from collections.abc import Sequence
from pathlib import Path

ACCOUNTS = ("cybermonklabs", "sjawhar")
# What each image build reads; bun.lock is in both.
BUILDS = {
    "worker": (
        Path("packages/daemon/docker/worker.Dockerfile"),
        Path(".omp-pin"),
        Path("packages/daemon/docker/omp-plugins/package.json"),
        Path("packages/daemon/docker/omp-plugins/bun.lock"),
        # Where the build reads its tools' licences, at the pins above.
        Path("bazel/images/worker_notice_sources.bzl"),
        Path("bun.lock"),
        Path("packages/daemon/docker/codegraph/bun.lock"),
        Path("packages/daemon/docker/language-servers/package-lock.json"),
        Path("packages/daemon/docker/claude-code/package-lock.json"),
        Path("packages/daemon/docker/claude-code-acp/package-lock.json"),
    ),
    "envoy": (
        # The NATS server fork-envoy-image.yaml's smoke test starts beside the built image.
        Path("packages/envoy/internal/testnats/nats.go"),
        Path("packages/envoy/docker/Dockerfile"),
        Path("bun.lock"),
        Path("packages/tl-dispatch/docker/Dockerfile"),
        Path("packages/tl-dispatch/bun.lock"),
        Path("packages/ui/bun.lock"),
    ),
}
SOURCES = tuple(dict.fromkeys(name for names in BUILDS.values() for name in names))
# The files a rule here maps; apply only checks the others.
MAPPED = (
    Path("packages/daemon/docker/worker.Dockerfile"),
    Path(".omp-pin"),
    Path("packages/daemon/docker/omp-plugins/package.json"),
    Path("packages/daemon/docker/omp-plugins/bun.lock"),
    Path("bazel/images/worker_notice_sources.bzl"),
    Path("packages/envoy/internal/testnats/nats.go"),
)
ACCOUNT = "(?:" + "|".join(ACCOUNTS) + ")"
PIN = re.compile(rf"github:{ACCOUNT}/([A-Za-z0-9._-]+)@([A-Za-z0-9._-]+)")
COMMIT = re.compile(rf"github:{ACCOUNT}/([A-Za-z0-9._-]+)#([0-9a-f]{{7,40}})")
# A bun.lock entry's tarball folder and integrity: "<account>-<repo>-<short commit>", "sha512-...".
TARBALL = re.compile(rf'"{ACCOUNT}-([A-Za-z0-9._-]+)-([0-9a-f]{{7}})", "sha512-[A-Za-z0-9+/=]+"')
HUB_IMAGE = re.compile(rf'(const HubImage = )"ghcr\.io/{ACCOUNT}/[^"]+"')
OFFICIAL_IMAGE = re.compile(r'^const Image = ("docker\.io/library/nats:[^"@]+@sha256:[0-9a-f]{64}")$', re.M)
LEFT = re.compile(
    rf"ghcr\.io/{ACCOUNT}/|github:{ACCOUNT}/|raw\.githubusercontent\.com/{ACCOUNT}/"
    rf"|codeload\.github\.com/{ACCOUNT}/|api\.github\.com/repos/{ACCOUNT}/|\"{ACCOUNT}-[A-Za-z0-9._-]+-[0-9a-f]{{7}}\""
    rf"|github\.com/{ACCOUNT}/[^\s\"']*/(?:releases/download|archive|tarball)/"
    rf"|git\+(?:ssh|https)://(?:git@)?github\.com[:/]{ACCOUNT}/|github\.com[:/]{ACCOUNT}/[^\s\"']+\.git\b"
)


def fail(message: str) -> None:
    print(f"fork-sources.sh: {message}", file=sys.stderr)
    raise SystemExit(1)


def tarball_integrity(repository: str, commit: str) -> str:
    """Bun's integrity for a github: dependency: the sha512 of the API tarball, which codeload serves."""
    done = subprocess.run(
        ["curl", "-fsSL", "--retry", "3", "--retry-all-errors", "--max-time", "120", f"https://codeload.github.com/{repository}/legacy.tar.gz/{commit}"],
        capture_output=True,
    )
    if done.returncode != 0:
        fail(f"{repository} serves no tarball of {commit}: {done.stderr.decode().strip()}")
    return "sha512-" + base64.b64encode(hashlib.sha512(done.stdout).digest()).decode()


def apply(root: Path, owner: str, names: Sequence[Path]) -> list[tuple[str, str]]:
    """Rewrites the mapped files among names under root, and checks each name; returns each (kind, source) they now read."""
    reads: list[tuple[str, str]] = []
    problems: list[str] = []
    for name in names:
        path = root / name

        def from_fork(found: re.Match[str]) -> str:
            reads.append(("release", f"{found.group(0)} {owner}/{found.group(1)}@{found.group(2)}"))
            return f"github:{owner}/{found.group(1)}@{found.group(2)}"

        def from_fork_commit(found: re.Match[str]) -> str:
            if len(found.group(2)) == 40:
                reads.append(("commit", f"{found.group(0)} {owner}/{found.group(1)}#{found.group(2)}"))
            return f"github:{owner}/{found.group(1)}#{found.group(2)}"

        if not path.is_file():
            fail(f"{name} is gone: map what replaced it in .github/scripts/fork-sources.sh")
        text = path.read_text(encoding="utf-8")
        full = set(re.findall(r"#([0-9a-f]{40})", text))

        def from_fork_tarball(found: re.Match[str]) -> str:
            repo, short = found.groups()
            commit = [sha for sha in full if sha.startswith(short)]
            if len(commit) != 1:
                problems.append(f"{name}: {found.group(0)[:60]} has no one full commit in the file")
                return found.group(0)
            return f'"{owner}-{repo}-{short}", "{tarball_integrity(f"{owner}/{repo}", commit[0])}"'

        if name in MAPPED:
            text = TARBALL.sub(from_fork_tarball, text)
            text = COMMIT.sub(from_fork_commit, PIN.sub(from_fork, text))
            if official := OFFICIAL_IMAGE.search(text):
                text, mapped = HUB_IMAGE.subn(rf"\g<1>{official.group(1)}", text)
                if mapped:
                    reads.append(("image", official.group(1).strip('"')))
            path.write_text(text, encoding="utf-8")
        for number, line in enumerate(text.splitlines(), start=1):
            if not line.lstrip().startswith(("#", "//")) and LEFT.search(line):
                problems.append(f"{name}:{number}: {line.strip()[:200]}")
    if problems:
        fail("these build sources are still a person's account, and no rule here maps them:\n  " + "\n  ".join(problems))
    return sorted(set(reads))


def gh(*args: str, missing_ok: bool = False) -> str | None:
    """The output of a gh call; None for a 404 when missing_ok is set. Any other failure fails."""
    done = subprocess.run(["gh", *args], capture_output=True, text=True)
    if done.returncode == 0:
        return done.stdout
    if missing_ok and "HTTP 404" in done.stderr:
        return None
    fail(f"gh {' '.join(args)} failed: {done.stderr.strip()}")
    return None


def release_assets(repository: str, version: str) -> list[str] | None:
    found = gh("api", f"repos/{repository}/releases/tags/v{version}", "--jq", "[.assets[].name]", missing_ok=True)
    return None if found is None else sorted(json.loads(found))


def planned_reads(owner: str) -> list[tuple[str, str]]:
    """What apply would read, worked out on a scratch copy so the checkout stays as it is."""
    with tempfile.TemporaryDirectory() as scratch:
        root = Path(scratch)
        for name in SOURCES:
            if name.is_file():
                (root / name).parent.mkdir(parents=True, exist_ok=True)
                shutil.copyfile(name, root / name)
        return apply(root, owner, SOURCES)


def missing_releases(reads: list[tuple[str, str]]) -> list[tuple[str, str, str]]:
    """Each (source repository, copy repository, version) whose copy lacks a file of the source."""
    missing = []
    for kind, source in reads:
        if kind != "release":
            continue
        pin, target = source.split(" ")
        repository, _, version = target.partition("@")
        origin = pin.removeprefix("github:").split("@", 1)[0]
        have = release_assets(repository, version)
        want = release_assets(origin, version) or []
        if not have or not set(want) <= set(have):
            missing.append((origin, repository, version))
    return missing


def missing_commits(reads: list[tuple[str, str]]) -> list[tuple[str, str]]:
    """Each (fork repository, commit) whose fork lacks the tag commit-<commit> on that commit."""
    missing = []
    for kind, source in reads:
        if kind != "commit":
            continue
        repository, _, commit = source.split(" ")[1].partition("#")
        tagged = gh("api", f"repos/{repository}/git/ref/tags/commit-{commit}", "--jq", ".object.sha", missing_ok=True)
        if tagged is None or tagged.strip() != commit:
            missing.append((repository, commit))
    return missing


def check(owner: str) -> None:
    if not os.environ.get("GH_TOKEN"):
        fail("check needs GH_TOKEN")
    reads = planned_reads(owner)
    for kind, source in reads:
        print(f"{kind:8} {source}")
    missing = [f"{copy} release v{version} (a copy of {origin}'s): run fork-sources.sh copy" for origin, copy, version in missing_releases(reads)]
    missing += [f"{fork} tag commit-{commit}: run fork-sources.sh copy" for fork, commit in missing_commits(reads)]
    if missing:
        fail("these copies are missing:\n  " + "\n  ".join(missing))


def copy(owner: str) -> None:
    """Copies each missing tool release (a tag on the source's commit, then its files) and commit tag."""
    reads = planned_reads(owner)
    for fork, commit in missing_commits(reads):
        gh("api", "-X", "POST", f"repos/{fork}/git/refs", "-f", f"ref=refs/tags/commit-{commit}", "-f", f"sha={commit}")
        print(f"tagged   {fork} commit-{commit}")
    for origin, target, version in missing_releases(reads):
        tag = f"v{version}"
        kind, sha = str(gh("api", f"repos/{origin}/git/ref/tags/{tag}", "--jq", ".object.type + \" \" + .object.sha")).split()
        if kind == "tag":
            sha = str(gh("api", f"repos/{origin}/git/tags/{sha}", "--jq", ".object.sha")).strip()
        if gh("api", f"repos/{target}/git/ref/tags/{tag}", missing_ok=True) is None:
            gh("api", "-X", "POST", f"repos/{target}/git/refs", "-f", f"ref=refs/tags/{tag}", "-f", f"sha={sha}")
        with tempfile.TemporaryDirectory() as files:
            gh("release", "download", tag, "--repo", origin, "--dir", files)
            uploads = sorted(str(path) for path in Path(files).iterdir())
            if release_assets(target, version) is None:
                gh("release", "create", tag, "--repo", target, "--verify-tag", "--title", tag, "--notes", f"A copy of {origin}'s release {tag}, file for file.", *uploads)
            else:
                gh("release", "upload", tag, "--repo", target, "--clobber", *uploads)
        print(f"copied   {origin}@{tag} -> {target} ({sha})")


def main(arguments: list[str]) -> None:
    owner = os.environ.get("GITHUB_REPOSITORY_OWNER") or os.environ.get("GITHUB_REPOSITORY", "").partition("/")[0]
    if not owner:
        fail("GITHUB_REPOSITORY_OWNER is unset")
    if arguments not in (*(["apply", build] for build in BUILDS), ["check"], ["copy"]):
        print(f"usage: fork-sources.sh apply {'|'.join(BUILDS)}, check or copy", file=sys.stderr)
        raise SystemExit(2)
    if owner in ACCOUNTS:
        print(f"{owner} reads its own sources; nothing to map")
        return
    if arguments[0] == "apply":
        for kind, source in apply(Path("."), owner, BUILDS[arguments[1]]):
            print(f"{kind:8} {source}")
    elif arguments == ["check"]:
        check(owner)
    else:
        copy(owner)


main(sys.argv[1:])
PY
