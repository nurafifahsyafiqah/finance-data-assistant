import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadQuestions } from '../src/assistant.js';
import { buildReportingDatabase } from '../src/database.js';
import { checkSql, QueryError, runQuery } from '../src/run-query.js';

const folder = mkdtempSync(join(tmpdir(), 'finance-'));
const path = join(folder, 'test.db');
before(() => buildReportingDatabase(path));
after(() => rmSync(folder, { recursive: true, force: true }));

test('only one SELECT gets through the first check', () => {
  for (const sql of ['DELETE FROM invoices', 'SELECT 1; DROP TABLE invoices', "ATTACH 'x' AS y", 'PRAGMA table_info(invoices)', 'SELECT 1 -- hi', '', null]) {
    assert.throws(() => checkSql(sql), QueryError, String(sql));
  }
  assert.equal(checkSql('SELECT 1;'), 'SELECT 1');
  assert.equal(checkSql("SELECT 'a;b -- c'"), "SELECT 'a;b -- c'");
});
test('the read-only connection stops a write that starts with WITH', async () => {
  await assert.rejects(runQuery(path, 'WITH x AS (SELECT 1) DELETE FROM invoices'), /readonly/i);
  assert.equal((await runQuery(path, 'SELECT COUNT(*) FROM invoices')).rows[0][0], 180);
});
test('bank accounts are not in the reporting database', async () => {
  await assert.rejects(runQuery(path, 'SELECT bankAccount FROM vendors'), /no such column/);
  const { rows } = await runQuery(path, 'SELECT * FROM vendors');
  assert.ok(!JSON.stringify(rows).includes('DEMO-'));
});
test('an endless query is killed', async () => {
  const sql = 'WITH RECURSIVE n(x) AS (SELECT 1 UNION ALL SELECT x + 1 FROM n) SELECT COUNT(*) FROM n';
  await assert.rejects(runQuery(path, sql, { timeoutMs: 500 }), /too long/);
});
test('rows are capped and marked', async () => {
  const result = await runQuery(path, 'SELECT id FROM invoices', { maxRows: 5 });
  assert.equal(result.rows.length, 5);
  assert.equal(result.truncated, true);
});
test('every saved query runs and returns rows', async () => {
  for (const { question, sql } of await loadQuestions()) {
    assert.ok((await runQuery(path, sql)).rows.length > 0, question);
  }
});
