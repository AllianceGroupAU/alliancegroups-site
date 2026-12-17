#!/usr/bin/env python3
"""Re-export the live site (KV namespace SITE + Worker alliance-main-site) into kv-snapshot/.

Needs CLOUDFLARE_API_TOKEN with Account > Workers KV Storage: Read and Workers Scripts: Read.
Usage: CLOUDFLARE_API_TOKEN=... python3 scripts/export-live-kv.py
Wipes and rewrites kv-snapshot/site, kv-snapshot/backups, kv-snapshot/worker and manifest.json.
"""
import hashlib, json, os, re, shutil, sys, time, urllib.error, urllib.parse, urllib.request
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


def list_keys():
    keys, cursor = [], None
    while True:
        q = {"limit": 1000, **({"cursor": cursor} if cursor else {})}
        j = json.loads(get(f"{BASE}/storage/kv/namespaces/{NAMESPACE}/keys?" + urllib.parse.urlencode(q)))
        keys += [k["name"] for k in j["result"]]
        cursor = j["result_info"].get("cursor")
        if not cursor:
            return keys


def local_path(key):
    if key.startswith("backup:"):
        _, label, original = key.split(":", 2)
        return os.path.join(ROOT, "backups", label + original)
    return os.path.join(ROOT, "site" + key)


def main():
    for d in ("site", "backups", "worker"):
        shutil.rmtree(os.path.join(ROOT, d), ignore_errors=True)
    keys = list_keys()
    manifest = {}

    def fetch(key):
        data = get(f"{BASE}/storage/kv/namespaces/{NAMESPACE}/values/" + urllib.parse.quote(key, safe=""))
        path = local_path(key)
        os.makedirs(os.path.dirname(path), exist_ok=True)
        with open(path, "wb") as f:
            f.write(data)
        return key, {"bytes": len(data), "sha256": hashlib.sha256(data).hexdigest()}

    with ThreadPoolExecutor(6) as ex:
        manifest = dict(ex.map(fetch, keys))
    with open(os.path.join(ROOT, "manifest.json"), "w") as f:
        json.dump(manifest, f, indent=1, sort_keys=True)

    raw = get(f"{BASE}/workers/scripts/{WORKER}/content/v2")
    boundary = raw.split(b"\r\n", 1)[0]
    os.makedirs(os.path.join(ROOT, "worker"), exist_ok=True)
    for part in raw.split(boundary)[1:]:
        if part.startswith(b"--"):
            break
        header, body = part.split(b"\r\n\r\n", 1)
        name = re.search(rb'filename="([^"]+)"', header).group(1).decode()
        with open(os.path.join(ROOT, "worker", os.path.basename(name)), "wb") as f:
            f.write(body[:-2])
    settings = json.loads(get(f"{BASE}/workers/scripts/{WORKER}/settings"))["result"]
    keep = ("bindings", "compatibility_date", "compatibility_flags", "placement", "observability", "usage_model")
    with open(os.path.join(ROOT, "worker", "settings.json"), "w") as f:
        json.dump({k: settings.get(k) for k in keep}, f, indent=1)
    print(f"Exported {len(keys)} KV keys, {sum(v['bytes'] for v in manifest.values())} bytes")


if __name__ == "__main__":
    main()
