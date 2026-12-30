// Runs one query in its own process. Started by run-query.js.
import { DatabaseSync } from 'node:sqlite';

let input = '';
for await (const part of process.stdin) input += part;
const { path, sql, maxRows } = JSON.parse(input);

try {
  const db = new DatabaseSync(path, { readOnly: true });
  const statement = db.prepare(sql);
  const columns = statement.columns().map((c) => c.name);
  statement.setReturnArrays(true);
  const rows = [];
  let truncated = false;
  for (const row of statement.iterate()) {
    if (rows.length === maxRows) { truncated = true; break; }
    rows.push(row.map((cell) => (typeof cell === 'string' ? cell.slice(0, 200) : cell instanceof Uint8Array ? '(binary)' : cell)));
  }
  process.stdout.write(JSON.stringify({ columns, rows, truncated }));
} catch (error) {
  process.stdout.write(JSON.stringify({ error: error.message }));
}
