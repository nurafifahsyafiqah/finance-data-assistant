import { AS_OF } from '../data/source.js';

const NUMBER = /\d[\d,]*(?:\.\d+)?/g;
const numbersIn = (text) => (String(text).match(NUMBER) ?? []).map((n) => n.replace(/,+$/, '').replaceAll(',', ''));

// Finds numbers in the answer that are not in the query result or the question.
// It catches invented or miscalculated figures. It cannot tell whether the SQL
// itself asked for the right thing.
export function unsupportedNumbers(answer, { question, rows }) {
  const known = new Set([...numbersIn(question), AS_OF.slice(0, 4)].map(Number)); // the data's year is fine too
  const values = [rows.length];
  for (const cell of rows.flat()) {
    if (typeof cell === 'number') values.push(Math.abs(cell));
    else if (cell !== null) numbersIn(cell).forEach((n) => known.add(Number(n)));
  }
  return numbersIn(answer).filter((text) => {
    if (known.has(Number(text))) return false;
    const decimals = text.split('.')[1]?.length ?? 0;
    // RM 1,235 matches 1234.56, because rounding for the reader is fine.
    return !values.some((v) => Math.abs(v - Number(text)) <= 0.5 / 10 ** decimals + 1e-9);
  });
}
