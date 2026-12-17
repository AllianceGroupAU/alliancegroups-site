#!/usr/bin/env python3
"""Fetch every public URL from two local servers and require identical responses.

usage: compare_served.py <manifest.json> <port-original> <port-repo>
Compares status, content-type, cache-control, location, content-range and body for every
live key (plus directory and slash variants, 404s, a query string and a range request).
"""
import json, sys, urllib.error, urllib.request

manifest, port_a, port_b = sys.argv[1], int(sys.argv[2]), int(sys.argv[3])
live = sorted(k for k in json.load(open(manifest)) if not k.startswith("backup:"))
paths = set(live)
for k in live:
    if k.endswith("/index.html"):
        d = k[:-10]
        paths.add(d)
        if d != "/":
            paths.add(d[:-1])
paths |= {"/does-not-exist/", "/nope.css", "/about?x=1", "/assets/css/v4.css?v=9"}


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *a, **k):
        return None


opener = urllib.request.build_opener(NoRedirect)


def fetch(port, path, headers=None):
    try:
        r = opener.open(urllib.request.Request(f"http://localhost:{port}" + path, headers=headers or {}), timeout=30)
    except urllib.error.HTTPError as e:
        r = e
    h = r.headers
    loc = (h.get("location") or "").replace(str(port), "PORT")
    return (r.status, h.get("content-type"), h.get("cache-control"), loc, h.get("content-range")), r.read()


bad = [(p, fetch(port_a, p)[0], fetch(port_b, p)[0]) for p in sorted(paths) if fetch(port_a, p) != fetch(port_b, p)]
range_path = next((k for k in live if k.endswith((".woff2", ".webp"))), None)
if range_path and fetch(port_a, range_path, {"Range": "bytes=0-99"}) != fetch(port_b, range_path, {"Range": "bytes=0-99"}):
    bad.append(("range", range_path))
print(f"urls compared: {len(paths) + 1}, mismatches: {len(bad)}")
for b in bad[:20]:
    print("  MISMATCH", b)
sys.exit(1 if bad else 0)
