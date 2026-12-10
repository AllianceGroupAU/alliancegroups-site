// Local preview: runs the real Worker + a local D1 (data kept in .preview-data/) and a small proxy on
// http://localhost:8788 that adds a locally-signed Access token, so the Worker's own auth check stays ON.
// Usage: npm run preview   then open http://localhost:8788 (on your phone: http://<this-computer-ip>:8788)
import http from 'node:http';
import { startCrm } from '../test/helpers.js';
const fs = await import('node:fs');
const fresh = !fs.existsSync('.preview-data');
const c = await startCrm({ persist: '.preview-data', dbName: 'preview', withLeadsTable: fresh });
const target = new URL((await c.mf.ready).toString());
http.createServer((req, res) => {
  const headers = { ...req.headers, host: target.host, 'cf-access-jwt-assertion': c.token };
  if (headers.origin) headers.origin = target.origin;
  const up = http.request({ hostname: target.hostname, port: target.port, path: req.url, method: req.method, headers }, r => { res.writeHead(r.statusCode, r.headers); r.pipe(res); });
  req.pipe(up);
}).listen(8788, () => console.log('Preview on http://localhost:8788  (local test data only; Ctrl+C to stop)'));
