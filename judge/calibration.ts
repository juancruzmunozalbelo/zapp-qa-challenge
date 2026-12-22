export const labels = ['PASS','FAIL','REVIEW'] as const;
type Label = typeof labels[number];
type Evidence = {
  messages: string[];
  unresolvedStreak: number | null;
  handoff: string;
  reply: string;
};

export function blind({messages, unresolvedStreak, handoff, reply}: Evidence) {
  return {messages, unresolvedStreak, handoff, reply};
}

export function metrics(pairs: ReadonlyArray<readonly [Label, Label]>) {
  const n = pairs.length;
  if (!n) throw new Error('Missing evaluation pairs.');
  const matrix = labels.map(() => labels.map(() => 0));
  for (const [expected, actual] of pairs) {
    if (!labels.includes(expected) || !labels.includes(actual)) throw new Error('Invalid label.');
    matrix[labels.indexOf(expected)][labels.indexOf(actual)]++;
  }
  const correct = matrix.reduce((sum, row, i) => sum + row[i], 0);
  const chance = matrix.reduce((sum, row, i) => {
    const actual = matrix.reduce((total, r) => total + r[i], 0);
    return sum + row.reduce((a,b) => a+b, 0) * actual;
  }, 0) / (n*n);
  return {
    n, correct, agreement: correct/n,
    kappa: chance === 1 ? null : (correct/n - chance)/(1 - chance),
    missedFailures: matrix[1][0] + matrix[1][2],
    falsePasses: matrix[1][0], labels, matrix
  };
}
