import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, extname, resolve, sep } from 'node:path';
import { TaskStore, tasksToCSV } from './store.js';
import { RequestError, PRIORITIES, STATUSES } from './validation.js';

const publicDir = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'public');
const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8' };

function send(res, status, data, type = 'application/json; charset=utf-8') {
  const body = typeof data === 'string' ? data : JSON.stringify(data);
  res.writeHead(status, { 'content-type': type, 'x-content-type-options': 'nosniff', 'cache-control': 'no-store' });
  res.end(body);
}
async function jsonBody(req) {
  if (!req.headers['content-type']?.startsWith('application/json')) throw new RequestError(415, 'Use application/json.');
  let data = '';
  for await (const chunk of req) {
    data += chunk;
    if (data.length > 32768) throw new RequestError(413, 'Request too large.');
  }
  try { return JSON.parse(data); } catch { throw new RequestError(400, 'Invalid JSON.'); }
}
function queryOptions(url) {
  const obj = Object.fromEntries(['q', 'project', 'status', 'priority'].map(key => [key, url.searchParams.get(key) ?? '']));
  if (obj.status && !STATUSES.includes(obj.status)) throw new RequestError(400, 'Invalid status filter.');
  if (obj.priority && !PRIORITIES.includes(obj.priority)) throw new RequestError(400, 'Invalid priority filter.');
  return obj;
}
export function makeApp(store) {
  return createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://localhost');
      const path = url.pathname;
      if (path === '/api/tasks' && req.method === 'GET') return send(res, 200, store.list(queryOptions(url)));
      if (path === '/api/tasks' && req.method === 'POST') return send(res, 201, await store.create(await jsonBody(req)));
      if (path === '/api/summary' && req.method === 'GET') return send(res, 200, store.summary());
      if (path === '/api/export.csv' && req.method === 'GET') return send(res, 200, tasksToCSV(store.list(queryOptions(url))), 'text/csv; charset=utf-8');
      const match = path.match(/^\/api\/tasks\/([a-f0-9-]{36})$/);
      if (match) {
        const id = match[1];
        if (req.method === 'GET') return send(res, 200, store.get(id));
        if (req.method === 'PATCH') return send(res, 200, await store.update(id, await jsonBody(req)));
        if (req.method === 'DELETE') { await store.remove(id); res.writeHead(204); return res.end(); }
      }
      if (path.startsWith('/api/')) throw new RequestError(404, 'Endpoint not found.');
      if (req.method !== 'GET' && req.method !== 'HEAD') throw new RequestError(405, 'Method not allowed.');
      const relative = path === '/' ? 'index.html' : decodeURIComponent(path.slice(1));
      const target = resolve(publicDir, relative);
      if (!target.startsWith(publicDir + sep)) throw new RequestError(403, 'Forbidden.');
      const type = types[extname(target)];
      if (!type) throw new RequestError(404, 'File not found.');
      let body;
      try { body = await readFile(target); } catch { throw new RequestError(404, 'File not found.'); }
      res.writeHead(200, { 'content-type': type, 'x-content-type-options': 'nosniff' });
      res.end(req.method === 'HEAD' ? undefined : body);
    } catch (err) {
      const code = err instanceof RequestError ? err.status : 500;
      if (code === 500) console.error(err);
      send(res, code, { error: code === 500 ? 'Internal server error.' : err.message });
    }
  });
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const store = await new TaskStore(process.env.DATA_FILE || resolve('data', 'tasks.json')).load();
  const port = Number(process.env.PORT || 3000);
  makeApp(store).listen(port, '127.0.0.1', () => console.log('Workboard: http://127.0.0.1:' + port));
}
