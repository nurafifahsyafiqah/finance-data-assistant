# Finance data assistant

[![CI](https://github.com/nurafifahsyafiqah/finance-data-assistant/actions/workflows/ci.yml/badge.svg)](https://github.com/nurafifahsyafiqah/finance-data-assistant/actions/workflows/ci.yml)

Ask a finance database questions in plain English. AI writes the SQL. Code checks the query before it runs, and checks the numbers in the answer afterwards.

![Vendor spend, with the SQL that produced it](docs/screenshot.png)

All vendors and invoices in this repository are invented.

## How it works

```mermaid
flowchart LR
  Q[Question] --> M[Claude writes SQL]
  M --> C{One SELECT only?}
  C -- no --> M
  C -- yes --> P[Separate process, read-only database, time limit]
  P -- error --> M
  P -- rows --> A[Claude writes the answer]
  A --> N[Check the numbers against the rows]
  N --> U[Answer, rows, SQL and any warning]
```

## Safety

| Risk | Protection |
|---|---|
| The AI writes a query that changes data | Only one `SELECT` is accepted, and the database is opened read-only |
| It reads private data | Bank accounts are never copied to the reporting database |
| A query never finishes | Each query runs in its own process, which is stopped after 3 seconds |
| It invents a number | Numbers that are not in the query result are flagged |
| The query answers a different question | The SQL is always shown, and `npm run eval` measures accuracy |

## Run it

You need Node.js 22.13 or later. There is nothing to install.

```bash
npm start
```

Open http://localhost:3001. Without an API key it runs in **offline demo mode**: the sample questions use saved queries and no AI.

To ask your own questions, copy `env.example` to `.env`, add your Anthropic API key and restart. API calls cost money.

## Test it

```bash
npm test       # no API key needed: the model is faked
npm run eval   # needs an API key: compares the AI's results with hand-written queries
```

## Limits

- The number check finds invented figures. It cannot tell whether the SQL asked for the right thing.
- Six evaluation questions are a start, not proof of accuracy.
- Each question stands alone. There are no follow-up questions yet.
- There is no login, so run it on your own computer only.
- It uses Node's built-in SQLite, which is still marked experimental in Node 22.

## Next steps

- [ ] Add 20 more evaluation questions, including ones the data cannot answer
- [ ] Support follow-up questions
- [ ] Connect to a read-only MySQL user
