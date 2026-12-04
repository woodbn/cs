const $ = selector => document.querySelector(selector);
const statuses = [['backlog', 'Backlog'], ['todo', 'To do'], ['in-progress', 'In progress'], ['done', 'Done']];
let tasks = [];
let editingId = null;

async function api(path, options = {}) {
  const response = await fetch(path, { ...options, headers: { 'content-type': 'application/json', ...options.headers } });
  if (response.status === 204) return null;
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'HTTP ' + response.status);
  return data;
}
function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (key === 'className') node.className = value;
    else if (key === 'text') node.textContent = value;
    else node.setAttribute(key, value);
  }
  for (const child of children) node.append(child);
  return node;
}
function renderSummary(summary) {
  const info = [['Total tasks', summary.total], ['In progress', summary.byStatus['in-progress']], ['Completed', summary.completed], ['Overdue', summary.overdue]];
  $('#metrics').replaceChildren(...info.map(([label, count]) =>
    el('div', { className: 'metric' }, [el('strong', { text: String(count) }), el('span', { text: label })])));
}
function taskCard(task) {
  const card = el('article', { className: 'task' });
  card.append(el('div', { className: 'meta' }, [
    el('span', { className: 'tag ' + task.priority, text: task.priority }),
    el('small', { text: task.project })
  ]));
  card.append(el('h3', { text: task.title }));
  if (task.description) card.append(el('p', { text: task.description.length > 110 ? task.description.slice(0, 110) + '…' : task.description }));
  if (task.dueDate) card.append(el('p', { text: 'Due ' + task.dueDate }));
  const actions = el('div');
  const edit = el('button', { type: 'button', text: 'Edit', 'aria-label': 'Edit ' + task.title });
  edit.addEventListener('click', () => openEditor(task));
  const remove = el('button', { type: 'button', text: 'Delete', 'aria-label': 'Delete ' + task.title });
  remove.addEventListener('click', async () => {
    if (!confirm('Delete "' + task.title + '"?')) return;
    try { await api('/api/tasks/' + task.id, { method: 'DELETE' }); await load(); }
    catch (error) { showError(error); }
  });
  actions.append(edit, ' ', remove);
  card.append(actions);
  return card;
}
function renderBoard() {
  const search = $('#search').value.toLowerCase();
  const project = $('#projectFilter').value;
  const priority = $('#priorityFilter').value;
  const filtered = tasks.filter(task =>
    (!search || (task.title + ' ' + task.description).toLowerCase().includes(search)) &&
    (!project || task.project === project) &&
    (!priority || task.priority === priority));
  const lanes = statuses.map(([key, title]) => {
    const items = filtered.filter(task => task.status === key);
    const lane = el('section', { className: 'lane', 'aria-label': title });
    lane.append(el('h2', {}, [el('span', { text: title }), el('span', { text: String(items.length) })]));
    if (!items.length) lane.append(el('p', { className: 'empty', text: 'No tasks' }));
    lane.append(...items.map(taskCard));
    return lane;
  });
  $('#board').replaceChildren(...lanes);
}
async function load() {
  try {
    const [items, summary] = await Promise.all([api('/api/tasks'), api('/api/summary')]);
    tasks = items;
    renderSummary(summary);
    const filter = $('#projectFilter');
    const selected = filter.value;
    filter.replaceChildren(el('option', { value: '', text: 'All projects' }),
      ...summary.projects.map(name => el('option', { value: name, text: name })));
    filter.value = summary.projects.includes(selected) ? selected : '';
    renderBoard();
    $('#message').textContent = '';
  } catch (error) { showError(error); }
}
function showError(error) { $('#message').textContent = error.message; }
function openEditor(task = null) {
  editingId = task?.id ?? null;
  $('#dialogTitle').textContent = task ? 'Edit task' : 'New task';
  const form = $('#taskForm');
  form.reset();
  for (const field of ['title', 'description', 'project', 'status', 'priority', 'dueDate']) {
    if (task) form.elements.namedItem(field).value = task[field] ?? '';
  }
  $('#editor').showModal();
}
$('#taskForm').addEventListener('submit', async event => {
  event.preventDefault();
  const form = event.currentTarget;
  const data = Object.fromEntries(new FormData(form));
  data.dueDate ||= null;
  data.project ||= 'General';
  try {
    await api(editingId ? '/api/tasks/' + editingId : '/api/tasks',
      { method: editingId ? 'PATCH' : 'POST', body: JSON.stringify(data) });
    $('#editor').close();
    await load();
  } catch (error) { showError(error); }
});
$('#newTask').addEventListener('click', () => openEditor());
$('#cancel').addEventListener('click', () => $('#editor').close());
for (const id of ['search', 'projectFilter', 'priorityFilter']) {
  $('#' + id).addEventListener(id === 'search' ? 'input' : 'change', renderBoard);
}
load();
