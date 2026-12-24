import { scoreExpression, scoreRows } from './score-table';
import { readCells, writeCells } from './excel-products';
describe('Редактирование таблиц', () => {
  it('сохраняет порядок условий и пропуски', () => {
    const source = 'if(best < 0, empty, if(value == best, 3, if(value >= 0, 1.5, 1)))';
    const rows = scoreRows(source);
    expect(scoreExpression(rows)).toBe(source);
    rows[2].points = '2';
    expect(scoreExpression(rows)).toBe(source.replace('1.5', '2'));
  });
  it('оставляет сложное выражение для ручного редактирования', () => {
    expect(scoreRows('if(value > 2, value * 3, 0)')).toEqual([]);
  });
  it('сохраняет кавычки и переносы строк', () => {
    const data = [
      ['А "Б"', '12', '3'],
      ['А\nБ', '5', '4'],
    ];
    expect(readCells(writeCells(data))).toEqual(data);
  });
});
