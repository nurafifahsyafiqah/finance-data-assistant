const $ = (id) => document.getElementById(id);

// textContent only, never innerHTML: answers and database values are untrusted.
function el(tag, text = '', className = '') {
  const node = document.createElement(tag);
  node.textContent = text;
  node.className = className;
  return node;
}
const show = (value) =>
  value === null ? '' : typeof value !== 'number' ? value
    : value.toLocaleString('en-MY', Number.isInteger(value) ? {} : { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function table({ columns, rows }) {
  const numeric = columns.map((_, i) => rows.some((r) => typeof r[i] === 'number'));
  const line = (tag, cells) => {
    const tr = document.createElement('tr');
    tr.append(...cells.map((text, i) => el(tag, text, numeric[i] ? 'number' : '')));
    return tr;
  };
  const head = document.createElement('thead');
  head.append(line('th', columns.map((c) => c.replaceAll('_', ' '))));
  const body = document.createElement('tbody');
  body.append(...rows.map((r) => line('td', r.map(show))));
  const wrap = el('div', '', 'scroll');
  const node = document.createElement('table');
  node.append(head, body);
  wrap.append(node);
  return wrap;
}

async function ask(question) {
  $('question').value = question;
  $('send').disabled = true;
  $('output').replaceChildren(el('p', 'Working…', 'muted'));
  try {
    const response = await fetch('/api/questions', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ question }) });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error);
    const nodes = [el('p', data.answer, 'answer')];
    if (data.warning) nodes.push(el('p', data.warning, 'warning'));
    if (data.result) nodes.push(table(data.result), el('h2', 'SQL that ran'), el('pre', data.result.sql));
    for (const f of data.failed) nodes.push(el('h2', 'Rejected or failed query'), el('pre', f.sql), el('p', f.error, 'muted'));
    $('output').replaceChildren(...nodes);
  } catch (error) {
    $('output').replaceChildren(el('p', error.message, 'warning'));
  } finally {
    $('send').disabled = false;
  }
}

$('ask').addEventListener('submit', (event) => { event.preventDefault(); ask($('question').value); });
const status = await (await fetch('/api/status')).json();
$('mode').textContent = status.mode === 'ai' ? 'AI mode' : 'Offline demo: saved queries, no AI. Add an API key to ask your own questions.';
$('samples').append(...status.samples.map((question) => {
  const li = document.createElement('li');
  const button = el('button', question);
  button.type = 'button';
  button.addEventListener('click', () => ask(question));
  li.append(button);
  return li;
}));
