// Asks the real model each saved question and compares its result with a hand-written query.
import { createAssistant, loadQuestions } from '../src/assistant.js';
import { sameResult } from '../src/compare.js';

if (!process.env.ANTHROPIC_API_KEY) {
  console.error('The evaluation needs ANTHROPIC_API_KEY in .env, because it measures the real model.');
  process.exit(1);
}
const assistant = await createAssistant({ apiKey: process.env.ANTHROPIC_API_KEY, model: process.env.ANTHROPIC_MODEL || 'claude-haiku-5-5' });
const questions = await loadQuestions();
let right = 0;
for (const { question, sql } of questions) {
  const expected = await assistant.query(sql);
  const { result, failed, warning } = await assistant.ask(question);
  const ok = result !== null && sameResult(expected.rows, result.rows);
  right += ok ? 1 : 0;
  console.log(`${ok ? 'right' : 'WRONG'}  ${question}${failed.length ? `  (fixed after ${failed.length} failed)` : ''}${warning ? `  [${warning}]` : ''}`);
  if (!ok) console.log(`       ${result?.sql ?? 'no query'}`);
}
console.log(`\nCorrect: ${right}/${questions.length}`);
