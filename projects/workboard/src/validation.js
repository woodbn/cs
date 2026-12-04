export const STATUSES = ['backlog', 'todo', 'in-progress', 'done'];
export const PRIORITIES = ['low', 'medium', 'high'];

export class RequestError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
export function checkTask(input, { partial = false } = {}) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new RequestError(400, 'A JSON object is required.');
  const known = new Set(['title', 'description', 'status', 'priority', 'project', 'dueDate']);
  for (const field of Object.keys(input)) {
    if (!known.has(field)) throw new RequestError(400, 'Unknown field: ' + field);
  }
  if (!partial && !Object.hasOwn(input, 'title')) throw new RequestError(400, 'Title is required.');
  if (partial && Object.keys(input).length === 0) throw new RequestError(400, 'At least one field is required.');
  const out = {};
  for (const field of ['title', 'description', 'project']) {
    if (!(field in input)) continue;
    if (typeof input[field] !== 'string') throw new RequestError(400, field + ' must be text.');
    const value = input[field].trim();
    const max = field === 'description' ? 2000 : 120;
    if (value.length > max || (field === 'title' && value.length === 0)) {
      throw new RequestError(400, field + ' must have 1-' + max + ' characters or be empty.');
    }
    out[field] = value;
  }
  for (const [field, allowed] of [['status', STATUSES], ['priority', PRIORITIES]]) {
    if (!(field in input)) continue;
    if (!allowed.includes(input[field])) throw new RequestError(400, 'Invalid ' + field + '.');
    out[field] = input[field];
  }
  if ('dueDate' in input) {
    const value = input.dueDate;
    if (value !== null && (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(Date.parse(value + 'T00:00:00Z')) || new Date(value + 'T00:00:00Z').toISOString().slice(0, 10) !== value)) {
      throw new RequestError(400, 'dueDate must be null or YYYY-MM-DD.');
    }
    out.dueDate = value;
  }
  return out;
}
