import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createAssistant } from '../src/assistant.js';
import { unsupportedNumbers } from '../src/check-answer.js';
import { sameResult } from '../src/compare.js';
import { createApp } from '../src/server.js';

const folder = mkdtempSync(join(tmpdir(), 'finance-'));
after(() => rmSync(folder, { recursive: true, force: true }));
let n = 0;
const start = (claude) => createAssistant({ claude, path: join(folder, `${++n}.db`) });

const sql = (query) => ({ content: [{ type: 'tool_use', id: `call-${query.length}`, name: 'run_query', input: { sql: query } }] });
const say = (text) => ({ content: [{ type: 'text', text }] });
// Plays back a fixed list of replies and records what was sent.
function fakeClaude(...replies) {
  const requests = [];
  return { requests, createMessage: async (r) => { requests.push(structuredClone(r)); return replies.shift(); } };
}

test('the model sees the database error and fixes its query', async () => {
  const claude = fakeClaude(sql('SELECT COUNT(*) FROM invoice'), sql('SELECT COUNT(*) FROM invoices'), say('There are 180 invoices.'));
  const reply = await (await start(claude)).ask('How many invoices?');
  assert.equal(reply.answer, 'There are 180 invoices.');
  assert.equal(reply.warning, null);
  assert.equal(reply.failed.length, 1);
  const toolResult = claude.requests[1].messages.at(-1).content[0];
  assert.equal(toolResult.is_error, true);
  assert.match(toolResult.content, /no such table/);
});
test('an invented number is flagged', async () => {
  const claude = fakeClaude(sql('SELECT COUNT(*) FROM invoices'), say('There are 250 invoices.'));
  assert.match((await (await start(claude)).ask('How many invoices?')).warning, /250/);
});
test('a number with no query behind it is flagged', async () => {
  assert.match((await (await start(fakeClaude(say('About 90.')))).ask('How many?')).warning, /90/);
});
test('it gives up after too many steps', async () => {
  const claude = fakeClaude(...Array.from({ length: 9 }, () => sql('DROP TABLE invoices')));
  const reply = await (await start(claude)).ask('Delete everything');
  assert.match(reply.answer, /No answer after 5 steps/);
  assert.equal(claude.requests.length, 5);
});
test('number check allows rounding, dates, the year and the question', () => {
  assert.deepEqual(unsupportedNumbers('In 2026 there were 15.', { question: 'How many?', rows: [[15]] }), []);
  const context = { question: 'Top 3 vendors?', rows: [['A', 1234.56], ['2026-11-05', -7]] };
  assert.deepEqual(unsupportedNumbers('Top 3: A at RM 1,235 (1,234.56) on 5 November 2026, 7 less.', context), []);
  assert.deepEqual(unsupportedNumbers('RM 1,300', context), ['1300']);
});
test('results are compared by value, not by SQL text', () => {
  assert.ok(sameResult([['a', 1], ['b', 2]], [['b', 9, 2], ['a', 9, 1]]));
  assert.ok(!sameResult([['a', 1]], [['a', 2]]));
  assert.ok(!sameResult([['a', 1]], [['a', 1], ['b', 2]]));
});
test('HTTP API', async (t) => {
  const server = createApp(await start());
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => server.close());
  const base = `http://127.0.0.1:${server.address().port}`;
  const post = (body, type = 'application/json') => fetch(`${base}/api/questions`, { method: 'POST', headers: { 'content-type': type }, body });
  assert.equal((await fetch(base)).status, 200);
  const { mode, samples } = await (await fetch(`${base}/api/status`)).json();
  assert.equal(mode, 'offline');
  assert.ok((await (await post(JSON.stringify({ question: samples[0] }))).json()).result.rows.length > 0);
  assert.equal((await post('{"question":""}')).status, 400);
  assert.equal((await post('{bad')).status, 400);
  assert.equal((await post('{}', 'text/plain')).status, 415);
  assert.equal((await post('x'.repeat(20_000))).status, 413);
  assert.equal((await fetch(`${base}/package.json`)).status, 404);
});
