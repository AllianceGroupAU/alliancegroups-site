var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// worker.js
function clean(value, max = 2e3) {
  if (Array.isArray(value)) return value.map((v) => clean(v, max)).filter(Boolean).join(", ");
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}
__name(clean, "clean");
var PRIVATE_HEADERS = { "Cache-Control": "no-store, private", "X-Robots-Tag": "noindex, nofollow", "X-Content-Type-Options": "nosniff" };
function privateJson(data, status = 200) {
  return Response.json(data, { status, headers: PRIVATE_HEADERS });
}
__name(privateJson, "privateJson");
function decodeSegment(value) {
  if (typeof value !== "string" || !/^[A-Za-z0-9_-]+$/.test(value)) throw Error("Bad encoding");
  const s = value.replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(s + "=".repeat((4 - s.length % 4) % 4)), (c) => c.charCodeAt(0));
}
__name(decodeSegment, "decodeSegment");
async function verifyOperationsUser(request, env, fetchImpl = fetch) {
  const team = String(env.ACCESS_TEAM_DOMAIN || "").trim().toLowerCase();
  const audience = String(env.ACCESS_AUD || "").trim();
  const allowed = String(env.ACCESS_ALLOWED_EMAILS || "").toLowerCase().split(",").map((s) => s.trim()).filter(Boolean);
  const jwt = request.headers.get("Cf-Access-Jwt-Assertion") || "";
  if (!/^[a-z0-9-]+\.cloudflareaccess\.com$/.test(team) || !audience || !allowed.length || jwt.length > 8192) return null;
  const parts = jwt.split(".");
  if (parts.length !== 3) return null;
  try {
    const header = JSON.parse(new TextDecoder().decode(decodeSegment(parts[0])));
    const claims = JSON.parse(new TextDecoder().decode(decodeSegment(parts[1])));
    const now = Math.floor(Date.now() / 1e3);
    if (header.alg !== "RS256" || !header.kid || claims.iss !== "https://" + team) return null;
    if (![claims.aud].flat().includes(audience) || !Number.isFinite(claims.exp) || claims.exp <= now) return null;
    if (claims.nbf && claims.nbf > now) return null;
    const email = String(claims.email || "").trim().toLowerCase();
    if (!allowed.includes(email)) return null;
    const response = await fetchImpl("https://" + team + "/cdn-cgi/access/certs");
    if (!response.ok) return null;
    const certs = await response.json();
    const jwk = (certs.keys || []).find((key2) => key2.kid === header.kid && key2.kty === "RSA");
    if (!jwk) return null;
    const key = await crypto.subtle.importKey("jwk", jwk, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
    const valid = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, decodeSegment(parts[2]), new TextEncoder().encode(parts[0] + "." + parts[1]));
    return valid ? { email } : null;
  } catch (error) {
    console.warn("Private access token rejected");
    return null;
  }
}
__name(verifyOperationsUser, "verifyOperationsUser");
async function operationsEvent(env, id, actor, kind, detail) {
  await env.CRM_DB.prepare("INSERT INTO lead_events(id,lead_id,actor,kind,detail,created_ms) VALUES(?,?,?,?,?,?)").bind(crypto.randomUUID(), id, actor, kind, detail, Date.now()).run();
}
__name(operationsEvent, "operationsEvent");
async function handleOperations(request, env, user) {
  const url = new URL(request.url);
  const path = url.pathname;
  const stages = /* @__PURE__ */ new Set(["new", "contacted", "qualified", "quoted", "won", "lost"]);
  const routes = /* @__PURE__ */ new Set(["review", "direct", "managed", "referral"]);
  try {
    if (path === "/api/internal/summary" && request.method === "GET") {
      const result = await env.CRM_DB.prepare("SELECT stage,COUNT(*) AS count FROM leads GROUP BY stage").all();
      return privateJson({ stages: result.results || [], source: "website_submissions" });
    }
    if (path === "/api/internal/leads" && request.method === "GET") {
      const status = url.searchParams.get("stage");
      if (status && !stages.has(status)) return privateJson({ error: "Invalid stage." }, 400);
      const query = status ? env.CRM_DB.prepare("SELECT * FROM leads WHERE stage=? ORDER BY priority DESC,received_ms DESC LIMIT 100").bind(status) : env.CRM_DB.prepare("SELECT * FROM leads ORDER BY priority DESC,received_ms DESC LIMIT 100");
      const result = await query.all();
      return privateJson({ leads: result.results || [] });
    }
    if (path === "/api/internal/drafts" && request.method === "GET") {
      const result = await env.CRM_DB.prepare("SELECT * FROM message_drafts ORDER BY created_ms DESC LIMIT 100").all();
      return privateJson({ drafts: result.results || [] });
    }
    const leadMatch = path.match(/^\/api\/internal\/leads\/([a-f0-9-]{36})(?:\/(drafts|documents))?$/);
    if (leadMatch) {
      const id = leadMatch[1], sub = leadMatch[2] || "";
      const lead = await env.CRM_DB.prepare("SELECT * FROM leads WHERE id=?").bind(id).first();
      if (!lead) return privateJson({ error: "Enquiry not found." }, 404);
      if (!sub && request.method === "GET") {
        const [events, docs, drafts] = await Promise.all([
          env.CRM_DB.prepare("SELECT * FROM lead_events WHERE lead_id=? ORDER BY created_ms DESC LIMIT 100").bind(id).all(),
          env.CRM_DB.prepare("SELECT id,file_name,mime_type,byte_size,uploaded_ms FROM lead_documents WHERE lead_id=? ORDER BY uploaded_ms DESC").bind(id).all(),
          env.CRM_DB.prepare("SELECT * FROM message_drafts WHERE lead_id=? ORDER BY created_ms DESC").bind(id).all()
        ]);
        return privateJson({ lead, events: events.results || [], documents: docs.results || [], drafts: drafts.results || [] });
      }
      if (!sub && request.method === "PATCH") {
        const body = await request.json().catch(() => null);
        if (!body || typeof body !== "object" || Array.isArray(body)) return privateJson({ error: "Invalid request." }, 400);
        const names = /* @__PURE__ */ new Set(["stage", "route", "priority", "next_action", "quote_cents"]);
        const keys = Object.keys(body);
        if (!keys.length || keys.some((k) => !names.has(k))) return privateJson({ error: "Unsupported field." }, 400);
        if (body.stage !== void 0 && !stages.has(body.stage)) return privateJson({ error: "Invalid stage." }, 400);
        if (body.route !== void 0 && !routes.has(body.route)) return privateJson({ error: "Invalid route." }, 400);
        if (body.priority !== void 0 && (!Number.isInteger(body.priority) || body.priority < 0 || body.priority > 100)) return privateJson({ error: "Invalid priority." }, 400);
        if (body.quote_cents !== void 0 && (!Number.isSafeInteger(body.quote_cents) || body.quote_cents < 0 || body.quote_cents > 1e10)) return privateJson({ error: "Invalid quote value." }, 400);
        if (body.next_action !== void 0 && (typeof body.next_action !== "string" || body.next_action.length > 1e3)) return privateJson({ error: "Invalid next action." }, 400);
        await env.CRM_DB.prepare("UPDATE leads SET " + keys.map((k) => k + "=?").join(",") + ",updated_ms=? WHERE id=?").bind(...keys.map((k) => body[k]), Date.now(), id).run();
        await operationsEvent(env, id, user.email, "lead_updated", JSON.stringify(body));
        return privateJson({ updated: true });
      }
      if (sub === "drafts" && request.method === "POST") {
        const body = await request.json().catch(() => null);
        if (!body || !["email", "sms"].includes(body.channel) || typeof body.body !== "string" || !body.body.trim() || body.body.length > 8e3) return privateJson({ error: "Invalid draft." }, 400);
        const draftId = crypto.randomUUID();
        await env.CRM_DB.prepare("INSERT INTO message_drafts(id,lead_id,channel,recipient,subject,body,created_by,created_ms) VALUES(?,?,?,?,?,?,?,?)").bind(draftId, id, body.channel, clean(body.recipient, 254), clean(body.subject, 220), body.body.trim(), user.email, Date.now()).run();
        await operationsEvent(env, id, user.email, "draft_saved", "Draft only; no message sent.");
        return privateJson({ id: draftId, status: "draft", sent: false }, 201);
      }
      if (sub === "documents" && request.method === "POST") return uploadInternalDocument(request, env, user, id);
    }
    const docMatch = path.match(/^\/api\/internal\/documents\/([a-f0-9-]{36})$/);
    if (docMatch && request.method === "GET") return downloadInternalDocument(env, docMatch[1]);
    return privateJson({ error: "Not found." }, 404);
  } catch (error) {
    console.error("Internal operations failed", error);
    return privateJson({ error: "Operations temporarily unavailable." }, 503);
  }
}
__name(handleOperations, "handleOperations");
async function uploadInternalDocument(request, env, user, leadId) {
  if (!env.CRM_FILES) return privateJson({ error: "Private evidence bucket not configured." }, 503);
  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  const allowed = ["application/pdf", "image/png", "image/jpeg"];
  if (!file || typeof file.arrayBuffer !== "function" || !allowed.includes(file.type) || file.size < 1 || file.size > 10485760) {
    return privateJson({ error: "PDF, JPEG or PNG required, maximum 10 MB." }, 400);
  }
  const id = crypto.randomUUID();
  const ext = file.type === "application/pdf" ? "pdf" : file.type === "image/png" ? "png" : "jpg";
  const key = "evidence/" + leadId + "/" + id + "." + ext;
  await env.CRM_FILES.put(key, await file.arrayBuffer(), { httpMetadata: { contentType: file.type } });
  try {
    await env.CRM_DB.prepare("INSERT INTO lead_documents(id,lead_id,object_key,file_name,mime_type,byte_size,uploaded_by,uploaded_ms) VALUES(?,?,?,?,?,?,?,?)").bind(id, leadId, key, clean(file.name, 200) || "evidence." + ext, file.type, file.size, user.email, Date.now()).run();
  } catch (error) {
    await env.CRM_FILES.delete(key);
    throw error;
  }
  await operationsEvent(env, leadId, user.email, "evidence_uploaded", "Private evidence attached.");
  return privateJson({ id, uploaded: true }, 201);
}
__name(uploadInternalDocument, "uploadInternalDocument");
async function downloadInternalDocument(env, id) {
  if (!env.CRM_FILES) return privateJson({ error: "Private evidence bucket not configured." }, 503);
  const record = await env.CRM_DB.prepare("SELECT object_key,mime_type FROM lead_documents WHERE id=?").bind(id).first();
  if (!record) return privateJson({ error: "Document not found." }, 404);
  const object = await env.CRM_FILES.get(record.object_key);
  if (!object) return privateJson({ error: "Evidence unavailable." }, 404);
  return new Response(object.body, { headers: { ...PRIVATE_HEADERS, "Content-Type": record.mime_type, "Content-Disposition": 'attachment; filename="evidence"' } });
}
__name(downloadInternalDocument, "downloadInternalDocument");
var SITE_TYPES = { html: "text/html; charset=utf-8", css: "text/css; charset=utf-8", js: "application/javascript; charset=utf-8", xml: "application/xml", txt: "text/plain; charset=utf-8", webmanifest: "application/manifest+json", png: "image/png", webp: "image/webp", avif: "image/avif", jpg: "image/jpeg", jpeg: "image/jpeg", ico: "image/x-icon", svg: "image/svg+xml", woff2: "font/woff2", json: "application/json", gif: "image/gif", mp4: "video/mp4", pdf: "application/pdf" };
async function serveSite(url, request, env) {
  let p;
  try { p = decodeURIComponent(url.pathname); } catch { return null; }
  const last = p.split("/").pop();
  if (!p.endsWith("/") && !last.includes(".")) {
    const hit = await env.SITE.get(p + "/index.html", "arrayBuffer");
    return hit === null ? null : Response.redirect(url.origin + p + "/" + url.search, 301);
  }
  if (p.endsWith("/index.html")) return Response.redirect(url.origin + p.slice(0, -10) + url.search, 301);
  const key = p.endsWith("/") ? p + "index.html" : p;
  const body = await env.SITE.get(key, "arrayBuffer");
  if (body === null) return null;
  const ext = key.split(".").pop().toLowerCase();
  const headers = { "content-type": SITE_TYPES[ext] || "application/octet-stream", "cache-control": ext === "html" || ext === "xml" ? "public, max-age=0, must-revalidate" : (ext === "css" || ext === "js") && url.searchParams.has("v") ? "public, max-age=31536000, immutable" : "public, max-age=86400" };
  headers["accept-ranges"] = "bytes";
  const size = body.byteLength;
  const range = request.headers.get("range");
  if (range && request.method !== "HEAD") {
    const m = /^bytes=(\d*)-(\d*)$/.exec(range.trim());
    if (m && (m[1] !== "" || m[2] !== "")) {
      let start, end;
      if (m[1] === "") { const n = Number(m[2]); start = Math.max(0, size - n); end = size - 1; }
      else { start = Number(m[1]); end = m[2] === "" ? size - 1 : Math.min(Number(m[2]), size - 1); }
      if (start >= size || start > end || (m[1] === "" && Number(m[2]) === 0)) {
        return new Response(null, { status: 416, headers: { ...headers, "content-range": `bytes */${size}` } });
      }
      return new Response(body.slice(start, end + 1), { status: 206, headers: { ...headers, "content-range": `bytes ${start}-${end}/${size}`, "content-length": String(end - start + 1) } });
    }
  }
  return new Response(request.method === "HEAD" ? null : body, { status: 200, headers });
}
__name(serveSite, "serveSite");
async function siteAsset(req, env) {
  const r = await serveSite(new URL(req.url), req, env);
  if (r) return r;
  const nf = await env.SITE.get("/404.html", "arrayBuffer");
  return new Response(req.method === "HEAD" ? null : nf, { status: 404, headers: { "content-type": "text/html; charset=utf-8" } });
}
__name(siteAsset, "siteAsset");
// ---- Ahrefs Bot Analytics (Cloudflare Worker method, inlined into this Worker) ----
// Ahrefs' own "Cloudflare Worker" installer deploys a separate worker on a "*domain/*" route. This site is
// already served by this Worker (custom domain + routes), so the payload Ahrefs documents is sent from here instead.
// It runs after the response is built, inside ctx.waitUntil(), so it never delays or alters the page.
// >>> PASTE THE KEY HERE <<< Ahrefs: Project Settings -> Bot Analytics -> Cloudflare Worker -> "Set up manually".
// Copy the value of WA_CF_DATA_KEY from the script Ahrefs shows. Leave as is (or empty) to keep this switched off.
// (Optionally store it instead as a Worker variable/secret named AHREFS_BOT_ANALYTICS_KEY, which takes precedence.)
var AHREFS_CF_DATA_KEY = "ZloHFDG43D3pSl3Aj5z6TA";
var AHREFS_ENDPOINT = "https://analytics.ahrefs.com/api/cf_worker";
var AHREFS_SKIP_PATHS = /^\/(ops(\/|$)|api\/)/;
function ahrefsKey(env) {
  const k = String(env && env.AHREFS_BOT_ANALYTICS_KEY || AHREFS_CF_DATA_KEY || "").trim();
  return k && !k.startsWith("PASTE_") ? k : "";
}
__name(ahrefsKey, "ahrefsKey");
async function sendAhrefsBotAnalytics(request, response, key) {
  try {
    const payload = {
      n: "serverpageview",
      u: request.url,
      ip: request.headers.get("cf-connecting-ip") || "",
      ua: request.headers.get("user-agent") || "",
      ct: response.headers.get("content-type") || "",
      m: request.method,
      s: response.status,
      k: key,
      r: request.headers.get("referer") || ""
    };
    const hs = {};
    for (const name of ["signature", "signature-input", "signature-agent"]) {
      const value = request.headers.get(name);
      if (value) hs[name] = value;
    }
    if (Object.keys(hs).length > 0) payload.hs = hs;
    const location = response.headers.get("location");
    if (location) payload.rhs = { location };
    const res = await fetch(AHREFS_ENDPOINT, { method: "POST", body: JSON.stringify(payload) });
    if (!res.ok) console.error("ahrefs bot analytics error:", res.status, res.statusText);
  } catch (error) {
    console.error("ahrefs bot analytics error:", error && error.message);
  }
}
__name(sendAhrefsBotAnalytics, "sendAhrefsBotAnalytics");
function queueAhrefsBotAnalytics(request, response, env, ctx) {
  try {
    const key = ahrefsKey(env);
    if (!key || !ctx || typeof ctx.waitUntil !== "function") return;
    if (AHREFS_SKIP_PATHS.test(new URL(request.url).pathname)) return;
    ctx.waitUntil(sendAhrefsBotAnalytics(request, response, key));
  } catch (error) {
    console.error("ahrefs bot analytics error:", error && error.message);
  }
}
__name(queueAhrefsBotAnalytics, "queueAhrefsBotAnalytics");
// ---- end Ahrefs Bot Analytics ----
async function handleSiteRequest(request, env, ctx) {
    const url = new URL(request.url);
    env = Object.assign({}, env, { ASSETS: { fetch: (r) => siteAsset(r, env) } });
    if (url.pathname === "/ops" || url.pathname.startsWith("/ops/") || url.pathname.startsWith("/api/internal/")) {
      const user = await verifyOperationsUser(request, env);
      if (!user) return privateJson({ error: "Private operations access denied." }, 403);
      if (!env.CRM_DB) return privateJson({ error: "CRM database not provisioned." }, 503);
      if (!["GET", "HEAD"].includes(request.method) && request.headers.get("Origin") !== url.origin) {
        return privateJson({ error: "Cross-site changes are not allowed." }, 403);
      }
      if (url.pathname.startsWith("/api/internal/")) return handleOperations(request, env, user);
      if (url.pathname === "/ops") return Response.redirect(url.origin + "/ops/", 302);
      const asset = await env.ASSETS.fetch(request);
      const headers = new Headers(asset.headers);
      for (const [key, value] of Object.entries(PRIVATE_HEADERS)) headers.set(key, value);
      return new Response(asset.body, { status: asset.status, headers });
    }
    if (env.SITE && (request.method === "GET" || request.method === "HEAD")) {
      const r = await serveSite(url, request, env);
      if (r) return r;
    }
    return env.ASSETS.fetch(request);
}
__name(handleSiteRequest, "handleSiteRequest");
var worker_default = {
  async fetch(request, env, ctx) {
    const response = await handleSiteRequest(request, env, ctx);
    queueAhrefsBotAnalytics(request, response, env, ctx);
    return response;
  }
};
export {
  worker_default as default,
  verifyOperationsUser
};
//# sourceMappingURL=worker.js.map