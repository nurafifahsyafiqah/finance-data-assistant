import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const RUNNER = fileURLToPath(new URL('./query-runner.js', import.meta.url));

export class QueryError extends Error {}

// First check: one SELECT and nothing else. The read-only connection is the second.
export function checkSql(sql) {
  if (typeof sql !== 'string' || !sql.trim()) throw new QueryError('The query is empty.');
  if (sql.length > 4000) throw new QueryError('The query is too long.');
  const clean = sql.trim().replace(/;\s*$/, '');
  // Blank out quoted text so a ; or -- inside a value is not mistaken for SQL.
  const code = clean.replace(/'(?:[^']|'')*'|"(?:[^"]|"")*"/g, "''");
  if (/;|--|\/\*/.test(code)) throw new QueryError('Send one query, with no comments.');
  if (!/^(select|with)\b/i.test(code)) throw new QueryError('Only SELECT queries are allowed.');
  return clean;
}

// A separate process, because a slow SQLite query cannot be interrupted from
// JavaScript. A process can always be killed.
export async function runQuery(path, sql, { timeoutMs = 3000, maxRows = 200 } = {}) {
  const checked = checkSql(sql);
  const output = await new Promise((resolve, reject) => {
    const child = execFile(
      process.execPath,
      ['--disable-warning=ExperimentalWarning', RUNNER],
      // Only what Windows needs to start a process. The API key is not passed on.
      { timeout: timeoutMs, killSignal: 'SIGKILL', maxBuffer: 1_000_000, env: { SystemRoot: process.env.SystemRoot ?? '' } },
      (error, stdout) => {
        if (error?.killed) reject(new QueryError('The query took too long or returned too much data.'));
        else if (error) reject(new QueryError('The query could not be run.'));
        else resolve(stdout);
      },
    );
    child.stdin.on('error', () => {}); // the process may be killed before it reads everything
    child.stdin.end(JSON.stringify({ path, sql: checked, maxRows }));
  });
  const result = JSON.parse(output);
  if (result.error) throw new QueryError(result.error);
  return { sql: checked, ...result };
}
