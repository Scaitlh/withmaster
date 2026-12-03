#!/usr/bin/env python3
"""Push the tracked working tree to GitHub through the REST API.

Fallback for environments where the git://https:// transport is blocked but
api.github.com is reachable. Credentials are read from the local Git
credential manager and never written to disk.
"""
from __future__ import annotations

import base64
import json
import subprocess
import time
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OWNER = "Scaitlh"
REPO = "withmaster"
API = "https://api.github.com"


def get_token() -> str:
    out = subprocess.run(
        ["git", "credential", "fill"],
        input="protocol=https\nhost=github.com\n\n",
        capture_output=True,
        text=True,
        check=True,
    ).stdout
    for line in out.splitlines():
        if line.startswith("password="):
            return line.split("=", 1)[1]
    raise RuntimeError("no GitHub credential found in git credential manager")


TOKEN = get_token()
HEADERS = {
    "Authorization": f"Bearer {TOKEN}",
    "Accept": "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
    "User-Agent": "WithMaster-Push/1.0",
}


def request(method: str, path: str, payload: dict | None = None, retries: int = 5) -> dict:
    data = json.dumps(payload).encode("utf-8") if payload is not None else None
    req = urllib.request.Request(API + path, data=data, headers=HEADERS, method=method)
    for attempt in range(retries):
        try:
            with urllib.request.urlopen(req, timeout=90) as resp:
                return json.load(resp)
        except urllib.error.HTTPError as exc:
            body = exc.read().decode("utf-8", "ignore")[:800]
            raise RuntimeError(f"{method} {path} -> HTTP {exc.code}: {body}") from exc
        except (urllib.error.URLError, TimeoutError, OSError) as exc:
            if attempt == retries - 1:
                raise
            print(f"    retry {attempt + 1}: {exc}")
            time.sleep(1.5 * (attempt + 1))
    raise RuntimeError("unreachable")


def main() -> None:
    repo = request("GET", f"/repos/{OWNER}/{REPO}")
    branch = repo.get("default_branch") or "main"
    # GitHub rejects git/blob creation in a completely empty repository.
    # Bootstrap it with one file through the contents API first.
    try:
        request("GET", f"/repos/{OWNER}/{REPO}/git/ref/heads/{branch}")
    except RuntimeError:
        request("PUT", f"/repos/{OWNER}/{REPO}/contents/README.md", {
            "message": "chore: bootstrap repository",
            "content": base64.b64encode((ROOT / "README.md").read_bytes()).decode("ascii"),
        })
        print("Bootstrapped empty repository with README.md")

    files = subprocess.run(["git", "ls-files"], cwd=ROOT, capture_output=True, text=True, check=True).stdout.splitlines()
    print(f"Uploading {len(files)} files ...")
    tree = []
    for i, path in enumerate(files, 1):
        blob = request("POST", f"/repos/{OWNER}/{REPO}/git/blobs", {
            "content": base64.b64encode((ROOT / path).read_bytes()).decode("ascii"),
            "encoding": "base64",
        })
        tree.append({"path": path, "mode": "100644", "type": "blob", "sha": blob["sha"]})
        if i % 10 == 0 or i == len(files):
            print(f"  {i}/{len(files)}")

    tree_resp = request("POST", f"/repos/{OWNER}/{REPO}/git/trees", {"tree": tree})
    try:
        ref = request("GET", f"/repos/{OWNER}/{REPO}/git/ref/heads/{branch}")
        parents = [ref["object"]["sha"]]
    except RuntimeError:
        parents = []
    commit = request("POST", f"/repos/{OWNER}/{REPO}/git/commits", {
        "message": "feat: WithMaster - 13F tracker with master consensus matrix",
        "tree": tree_resp["sha"],
        "parents": parents,
    })
    try:
        request("PATCH", f"/repos/{OWNER}/{REPO}/git/refs/heads/{branch}", {
            "sha": commit["sha"],
            "force": True,
        })
    except RuntimeError:
        request("POST", f"/repos/{OWNER}/{REPO}/git/refs", {
            "ref": f"refs/heads/{branch}",
            "sha": commit["sha"],
        })
    print(f"Pushed commit {commit['sha'][:12]} to https://github.com/{OWNER}/{REPO} (branch {branch})")


if __name__ == "__main__":
    main()
