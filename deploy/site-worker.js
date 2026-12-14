// Entry point for deploying alliance-main-site from this repository.
//
// It runs the exact Worker code that was live on 15 Dec 2026 (kv-snapshot/worker/worker.js)
// but replaces the KV namespace `SITE` with the files in kv-snapshot/site/, served through
// Workers static assets (binding STATIC). Routing, headers, redirects and 404s therefore
// behave exactly as before; only the place the bytes come from changes.
import site from "../kv-snapshot/worker/worker.js";

function repoSite(env) {
  return {
    async get(key, type) {
      if (typeof key !== "string" || !key.startsWith("/")) return null;
      const res = await env.STATIC.fetch(new Request("https://static.invalid" + encodeURI(key)));
      if (res.status !== 200) return null;
      if (type === "arrayBuffer") return res.arrayBuffer();
      if (type === "json") return res.json();
      if (type === "stream") return res.body;
      return res.text();
    },
  };
}

export default {
  fetch(request, env, ctx) {
    return site.fetch(request, { ...env, SITE: repoSite(env) }, ctx);
  },
};
