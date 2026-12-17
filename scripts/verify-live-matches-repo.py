#!/usr/bin/env python3
"""Read-only drift check: does what is live in Cloudflare match kv-snapshot/ in this repo?

Compares every key in the live KV namespace SITE, and the deployed alliance-main-site
Worker source, with the files committed under kv-snapshot/. Writes nothing to Cloudflare.
Exits 1 and lists the differences if anything differs (changed, only live, only in repo).

Needs CLOUDFLARE_API_TOKEN with Workers KV Storage: Read and Workers Scripts: Read.
"""
import json, os, re, sys, time, urllib.error, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor

ACCOUNT = "d378090d44b62268a1e9d38b0389a806"
NAMESPACE = "f67b9ccc95814469a372b4d68c0eaa30"
WORKER = "alliance-main-site"
BASE = f"https://api.cloudflare.com/client/v4/accounts/{ACCOUNT}"
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "kv-snapshot")
TOKEN = os.environ.get("CLOUDFLARE_API_TOKEN") or sys.exit("Set CLOUDFLARE_API_TOKEN")


def get(url):
    req = urllib.request.Request(url, headers={"Authorization": "Bearer " + TOKEN})
    for attempt in range(6):
        try:
            with urllib.request.urlopen(req, timeout=60) as r:
                return r.read()
        except urllib.error.HTTPError as e:
            if e.code not in (429, 500, 502, 503, 504):
                raise
        except OSError:
            pass
        time.sleep(3 * (attempt + 1))
    raise RuntimeError("giving up on " + url)


def local_path(key):
    if key.startswith("backup:"):
        _, label, original = key.split(":", 2)
        return os.path.join(ROOT, "backups", label + original)
    return os.path.join(ROOT, "site" + key)


def repo_keys():
    keys = set()
    for sub, prefix in (("site", ""), ("backups", None)):
        base = os.path.join(ROOT, sub)
        for d, _, files in os.walk(base):
            for f in files:
                rel = "/" + os.path.relpath(os.path.join(d, f), base).replace(os.sep, "/")
                if sub == "site":
                    keys.add(rel)
                else:
                    label, _, rest = rel[1:].partition("/")
                    keys.add(f"backup:{label}:/{rest}")
    return keys


def main():
    live, cursor = [], None
    while True:
        q = {"limit": 1000, **({"cursor": cursor} if cursor else {})}
        j = json.loads(get(f"{BASE}/storage/kv/namespaces/{NAMESPACE}/keys?" + urllib.parse.urlencode(q)))
        live += [k["name"] for k in j["result"]]
        cursor = j["result_info"].get("cursor")
        if not cursor:
            break
    live_set, repo = set(live), repo_keys()
    only_live = sorted(live_set - repo)
    only_repo = sorted(repo - live_set)

    def check(key):
        p = local_path(key)
        if not os.path.exists(p):
            return key, True
        data = get(f"{BASE}/storage/kv/namespaces/{NAMESPACE}/values/" + urllib.parse.quote(key, safe=""))
        with open(p, "rb") as f:
            return key, data != f.read()

    with ThreadPoolExecutor(6) as ex:
        changed = sorted(k for k, diff in ex.map(check, [k for k in live if k in repo]) if diff)

    raw = get(f"{BASE}/workers/scripts/{WORKER}/content/v2")
    boundary = raw.split(b"\r\n", 1)[0]
    worker_ok = False
    with open(os.path.join(ROOT, "worker", "worker.js"), "rb") as f:
        repo_worker = f.read()
    for part in raw.split(boundary)[1:]:
        if part.startswith(b"--"):
            break
        header, body = part.split(b"\r\n\r\n", 1)
        if re.search(rb'filename="worker\.js"', header) and body[:-2] == repo_worker:
            worker_ok = True

    print(f"live keys {len(live)}, repo files {len(repo)}")
    print(f"changed {len(changed)}, only live {len(only_live)}, only repo {len(only_repo)}, worker.js identical: {worker_ok}")
    for label, items in (("CHANGED", changed), ("ONLY LIVE", only_live), ("ONLY IN REPO", only_repo)):
        for k in items[:50]:
            print(f"  {label}: {k}")
    sys.exit(0 if not (changed or only_live or only_repo) and worker_ok else 1)


if __name__ == "__main__":
    main()
