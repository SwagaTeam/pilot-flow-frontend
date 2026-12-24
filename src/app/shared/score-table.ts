export interface ScoreRow {
  variable: string;
  op: string;
  limit: string;
  points: string;
}

export function scoreRows(expression: string): ScoreRow[] {
  const rows: ScoreRow[] = [];
  let rest = expression.trim();
  const condition =
    /^if\s*\(\s*(rank|value|best|type)\s*(==|!=|>=|<=|>|<)\s*(best|\d+(?:\.\d+)?)\s*,\s*(empty|\d+(?:\.\d+)?)\s*,\s*/;
  for (let match = condition.exec(rest); match; match = condition.exec(rest)) {
    if (rest.endsWith(')') == false) return [];
    rows.push({ variable: match[1], op: match[2], limit: match[3], points: match[4] });
    rest = rest.slice(match[0].length, -1).trim();
  }
  if (/^(empty|\d+(?:\.\d+)?)$/.test(rest) == false) return [];
  return [...rows, { variable: '', op: '', limit: '', points: rest }];
}

export function scoreExpression(rows: ScoreRow[]): string {
  return rows.reduceRight(
    (fallback, r) =>
      r.variable
        ? 'if(' + r.variable + ' ' + r.op + ' ' + r.limit + ', ' + r.points + ', ' + fallback + ')'
        : r.points,
    '',
  );
}
