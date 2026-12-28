#!/usr/bin/env bash
# A fork's release images read no build source from a person's account. Upstream's build files name
# two such accounts, so the fork's image builds run this script on their checkout first; the tree
# stays upstream's, and a sync merges as it would without it.
#
#   fork-sources.sh apply   rewrites the build files in this checkout, and prints each source
#   fork-sources.sh check   applies to a scratch copy, then checks that each copy it reads exists
#   fork-sources.sh copy    copies each missing tool release into the owner's fork (write access)
#
# The rules, for a repository whose owner is not one of those accounts (upstream is left as it is):
#   * an image of upstream's CI package (the `registry:` of .github/ci-images.yaml) is read from
#     its row's `upstream:` origin at the row's digest, so the bytes are the ones upstream copied;
#     a row upstream builds itself has no origin, and is read from ghcr.io/<owner>/legion/ci;
#   * a `github:<account>/<repo>@<version>` tool pin is read from <owner>/<repo>, the owner's fork,
#     whose release v<version> must hold the source release's files (the Dockerfile checks each
#     archive's sha256, and reads licences at the tag);
#   * any other read of those accounts left in a build file fails the script, naming the line.
# `check` needs GH_TOKEN. The buildx driver image is a workflow line, so check-ci-images.sh holds it.
set -euo pipefail

cd "$(dirname "$0")/../.."
exec python3 -I - "$@" <<'PY'
import base64
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import urllib.error
import urllib.request
from pathlib import Path

import yaml

ACCOUNTS = ("cybermonklabs", "sjawhar")
CI_IMAGES = Path(".github/ci-images.yaml")
BUILD_FILES = (
    Path("packages/daemon/docker/worker.Dockerfile"),
    Path("packages/envoy/docker/Dockerfile"),
    Path("packages/envoy/docker/merge-window.Dockerfile"),
    Path(".omp-pin"),
    # The NATS server release-envoy-listener.yaml's smoke test starts beside the built image.
    Path("packages/envoy/internal/testnats/nats.go"),
)
ACCOUNT = "(?:" + "|".join(ACCOUNTS) + ")"
PIN = re.compile(rf"github:{ACCOUNT}/([A-Za-z0-9._-]+)@([A-Za-z0-9._-]+)")
LEFT = re.compile(
    rf"ghcr\.io/{ACCOUNT}/|github:{ACCOUNT}/|raw\.githubusercontent\.com/{ACCOUNT}/"
    rf"|github\.com/{ACCOUNT}/[^\s\"']*/(?:releases/download|archive)/"
)


def fail(message: str) -> None:
    print(f"fork-sources.sh: {message}", file=sys.stderr)
    raise SystemExit(1)


def apply(root: Path, owner: str) -> list[tuple[str, str]]:
    """Rewrites the build files under root; returns each (kind, source) they now read."""
    document = yaml.safe_load((root / CI_IMAGES).read_text(encoding="utf-8"))
    rows = {row["digest"]: row for row in document["images"]}
    image = re.compile(re.escape(document["registry"]) + r"@(sha256:[0-9a-f]{64})")
    reads: list[tuple[str, str]] = []
    problems: list[str] = []
    for name in BUILD_FILES:
        path = root / name

        def from_origin(found: re.Match[str]) -> str:
            row = rows.get(found.group(1))
            if row is None:
                problems.append(f"{name}: {found.group(0)} is no row of {CI_IMAGES}")
                return found.group(0)
            if "upstream" in row:
                source = row["upstream"].split("@", 1)[0] + "@" + found.group(1)
                reads.append(("image", source))
            else:
                source = f"ghcr.io/{owner.lower()}/legion/ci@{found.group(1)}"
                reads.append(("copy", source))
            return source

        def from_fork(found: re.Match[str]) -> str:
            reads.append(("release", f"{found.group(0)} {owner}/{found.group(1)}@{found.group(2)}"))
            return f"github:{owner}/{found.group(1)}@{found.group(2)}"

        text = PIN.sub(from_fork, image.sub(from_origin, path.read_text(encoding="utf-8")))
        path.write_text(text, encoding="utf-8")
        for number, line in enumerate(text.splitlines(), start=1):
            if not line.lstrip().startswith(("#", "//")) and LEFT.search(line):
                problems.append(f"{name}:{number}: {line.strip()[:200]}")
    if problems:
        fail("these build sources are still a person's account, and no rule here maps them:\n  " + "\n  ".join(problems))
    return sorted(set(reads))


def gh(*args: str) -> str | None:
    """The output of a gh call, or None when GitHub answers 404."""
    done = subprocess.run(["gh", *args], capture_output=True, text=True)
    if done.returncode == 0:
        return done.stdout
    if "HTTP 404" in done.stderr:
        return None
    fail(f"gh {' '.join(args)} failed: {done.stderr.strip()}")
    return None


def release_assets(repository: str, version: str) -> list[str] | None:
    found = gh("api", f"repos/{repository}/releases/tags/v{version}", "--jq", "[.assets[].name]")
    return None if found is None else sorted(json.loads(found))


def package_holds(reference: str, token: str) -> bool:
    repository, _, digest = reference.removeprefix("ghcr.io/").partition("@")
    request = urllib.request.Request(
        f"https://ghcr.io/v2/{repository}/manifests/{digest}",
        method="HEAD",
        headers={
            "Authorization": "Bearer " + base64.b64encode(token.encode()).decode(),
            "Accept": "application/vnd.oci.image.index.v1+json, application/vnd.oci.image.manifest.v1+json, "
            "application/vnd.docker.distribution.manifest.list.v2+json, application/vnd.docker.distribution.manifest.v2+json",
        },
    )
    try:
        with urllib.request.urlopen(request, timeout=30):
            return True
    except urllib.error.HTTPError as error:
        if error.code == 404:
            return False
        raise


def planned_reads(owner: str) -> list[tuple[str, str]]:
    """What apply would read, worked out on a scratch copy so the checkout stays as it is."""
    with tempfile.TemporaryDirectory() as scratch:
        root = Path(scratch)
        for name in (CI_IMAGES, *BUILD_FILES):
            (root / name).parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(name, root / name)
        return apply(root, owner)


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


def check(owner: str) -> None:
    token = os.environ.get("GH_TOKEN") or fail("check needs GH_TOKEN")
    reads = planned_reads(owner)
    for kind, source in reads:
        print(f"{kind:8} {source}")
    missing = [f"{source}: copy it there by digest from {CI_IMAGES}'s registry" for kind, source in reads if kind == "copy" and not package_holds(source, token)]
    missing += [f"{copy} release v{version} (a copy of {origin}'s): run fork-sources.sh copy" for origin, copy, version in missing_releases(reads)]
    if missing:
        fail("these copies are missing:\n  " + "\n  ".join(missing))


def copy(owner: str) -> None:
    """Copies each missing tool release: a tag on the source's commit, then the release's files."""
    for origin, target, version in missing_releases(planned_reads(owner)):
        tag = f"v{version}"
        kind, sha = (gh("api", f"repos/{origin}/git/ref/tags/{tag}", "--jq", ".object.type + \" \" + .object.sha") or fail(f"{origin} has no tag {tag}") or "").split()
        if kind == "tag":
            sha = (gh("api", f"repos/{origin}/git/tags/{sha}", "--jq", ".object.sha") or "").strip()
        if gh("api", f"repos/{target}/git/ref/tags/{tag}") is None:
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
    if arguments not in (["apply"], ["check"], ["copy"]):
        print("usage: fork-sources.sh apply|check|copy", file=sys.stderr)
        raise SystemExit(2)
    if owner in ACCOUNTS:
        print(f"{owner} reads its own sources; nothing to map")
        return
    if arguments == ["apply"]:
        for kind, source in apply(Path("."), owner):
            print(f"{kind:8} {source}")
    elif arguments == ["check"]:
        check(owner)
    else:
        copy(owner)


main(sys.argv[1:])
PY
