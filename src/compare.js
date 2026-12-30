const same = (a, b) => (typeof a === 'number' && typeof b === 'number' ? Math.abs(a - b) < 0.006 : a === b);

// Two queries can be written differently and both be right, so compare results.
// Extra columns and a different row order are fine. Missing or extra rows are not.
export function sameResult(expected, actual) {
  if (expected.length !== actual.length) return false;
  const left = [...actual];
  return expected.every((row) => {
    const at = left.findIndex((other) => row.every((cell) => other.some((o) => same(cell, o))));
    if (at < 0) return false;
    left.splice(at, 1);
    return true;
  });
}
