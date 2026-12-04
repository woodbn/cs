import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { dirname } from 'node:path';
import { checkTask, RequestError } from './validation.js';

export class TaskStore {
  constructor(filename) {
    this.filename = filename;
    this.tasks = new Map();
    this.pending = Promise.resolve();
  }
  async load() {
    try {
      const items = JSON.parse(await readFile(this.filename, 'utf8'));
      if (!Array.isArray(items)) throw new Error('Store must contain an array.');
      this.tasks = new Map(items.map(item => [item.id, item]));
    } catch (err) {
      if (err.code !== 'ENOENT') throw err;
    }
    return this;
  }
  async save() {
    await mkdir(dirname(this.filename), { recursive: true });
    const temp = this.filename + '.' + randomUUID() + '.tmp';
    await writeFile(temp, JSON.stringify([...this.tasks.values()], null, 2) + '\n');
    await rename(temp, this.filename);
  }
  mutate(fn) {
    const next = this.pending.then(async () => {
      const result = fn();
      await this.save();
      return result;
    });
    this.pending = next.catch(() => {});
    return next;
  }
  list({ q = '', project = '', status = '', priority = '' } = {}) {
    const term = q.toLowerCase().trim();
    return [...this.tasks.values()].filter(item =>
      (!term || (item.title + ' ' + item.description).toLowerCase().includes(term)) &&
      (!project || item.project.toLowerCase() === project.toLowerCase()) &&
      (!status || item.status === status) &&
      (!priority || item.priority === priority)
    ).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }
  get(id) {
    const task = this.tasks.get(id);
    if (!task) throw new RequestError(404, 'Task not found.');
    return task;
  }
  create(data) {
    const fields = checkTask(data);
    return this.mutate(() => {
      const now = new Date().toISOString();
      const task = { id: randomUUID(), title: fields.title, description: '', status: 'backlog', priority: 'medium', project: 'General', dueDate: null, ...fields, createdAt: now, updatedAt: now };
      this.tasks.set(task.id, task);
      return task;
    });
  }
  update(id, data) {
    const fields = checkTask(data, { partial: true });
    return this.mutate(() => {
      const updated = { ...this.get(id), ...fields, updatedAt: new Date().toISOString() };
      this.tasks.set(id, updated);
      return updated;
    });
  }
  remove(id) {
    return this.mutate(() => { this.get(id); this.tasks.delete(id); });
  }
  summary() {
    const tasks = [...this.tasks.values()];
    const byStatus = Object.fromEntries(['backlog', 'todo', 'in-progress', 'done'].map(key => [key, tasks.filter(task => task.status === key).length]));
    const active = tasks.filter(task => task.status !== 'done');
    return { total: tasks.length, active: active.length, completed: byStatus.done, overdue: active.filter(task => task.dueDate && task.dueDate < new Date().toISOString().slice(0, 10)).length, byStatus, projects: [...new Set(tasks.map(task => task.project))].sort() };
  }
}
export function tasksToCSV(tasks) {
  const fields = ['id', 'title', 'project', 'status', 'priority', 'dueDate', 'description', 'createdAt', 'updatedAt'];
  const esc = value => '"' + String(value ?? '').replaceAll('"', '""') + '"';
  return [fields.join(','), ...tasks.map(item => fields.map(field => esc(item[field])).join(','))].join('\r\n') + '\r\n';
}
