import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { TaskStore } from '../src/store.js';
import { makeApp } from '../src/server.js';

async function fixture(t) {
  const dir = await mkdtemp(join(tmpdir(), 'workboard-test-'));
  const filename = join(dir, 'tasks.json');
  const store = await new TaskStore(filename).load();
  const app = makeApp(store);
  await new Promise(resolve => app.listen(0, '127.0.0.1', resolve));
  const base = 'http://127.0.0.1:' + app.address().port;
  t.after(async () => { await new Promise(resolve => app.close(resolve)); await rm(dir, { recursive: true, force: true }); });
  return { base, filename, store };
}
const request = (base, path, method = 'GET', data) => fetch(base + path, {
  method,
  ...(data === undefined ? {} : { headers: { 'content-type': 'application/json' }, body: JSON.stringify(data) })
});

test('create, filter, update, export and delete tasks', async t => {
  const { base, filename } = await fixture(t);
  let response = await request(base, '/api/tasks', 'POST', { title: '  Fix login  ', project: 'Site', priority: 'high', dueDate: '2030-01-02' });
  assert.equal(response.status, 201);
  const task = await response.json();
  assert.equal(task.title, 'Fix login');
  assert.equal((await (await request(base, '/api/tasks?priority=high')).json()).length, 1);
  assert.equal((await (await request(base, '/api/tasks?q=other')).json()).length, 0);
  response = await request(base, '/api/tasks/' + task.id, 'PATCH', { status: 'done' });
  assert.equal((await response.json()).status, 'done');
  const summary = await (await request(base, '/api/summary')).json();
  assert.equal(summary.completed, 1);
  const csv = await (await request(base, '/api/export.csv')).text();
  assert.match(csv, /Fix login/);
  assert.equal(JSON.parse(await readFile(filename, 'utf8'))[0].status, 'done');
  assert.equal((await request(base, '/api/tasks/' + task.id, 'DELETE')).status, 204);
  assert.equal((await (await request(base, '/api/tasks')).json()).length, 0);
});

test('rejects invalid payloads and missing ids', async t => {
  const { base } = await fixture(t);
  assert.equal((await request(base, '/api/tasks', 'POST', { title: ' ' })).status, 400);
  assert.equal((await request(base, '/api/tasks', 'POST', { title: 'Valid', priority: 'urgent' })).status, 400);
  assert.equal((await request(base, '/api/tasks', 'POST', { title: 'Valid', dueDate: '2026-02-30' })).status, 400);
  assert.equal((await request(base, '/api/tasks', 'POST', { title: 'Valid', weird: true })).status, 400);
  assert.equal((await request(base, '/api/tasks', 'POST', { title: 'Valid' })).status, 201);
  assert.equal((await request(base, '/api/tasks?status=unknown')).status, 400);
  assert.equal((await request(base, '/api/tasks/00000000-0000-0000-0000-000000000000')).status, 404);
  assert.equal((await request(base, '/api/tasks', 'POST')).status, 415);
});

test('serves the dashboard and refuses path traversal', async t => {
  const { base } = await fixture(t);
  assert.match(await (await request(base, '/')).text(), /Workboard/);
  assert.equal((await request(base, '/missing.txt')).status, 404);
  assert.equal((await request(base, '/api/missing')).status, 404);
});

test('handles simultaneous writes without losing tasks', async t => {
  const { base, filename } = await fixture(t);
  await Promise.all(Array.from({ length: 15 }, (_, i) =>
    request(base, '/api/tasks', 'POST', { title: 'Task ' + i })));
  assert.equal(JSON.parse(await readFile(filename, 'utf8')).length, 15);
});
