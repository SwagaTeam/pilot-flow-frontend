import { emptyAnalysis } from '../core/model-defaults';
import { parseExcelProducts } from './excel-products';

describe('Pasting products from an Excel range', () => {
  const analysis = {
    ...emptyAnalysis(),
    financialPeriod: { start: '2025-11-01', end: '2026-10-31' },
  };
  it('preserves exact amounts, commas, spaces, zero and unknown cells', () => {
    const parsed = parseExcelProducts(
      'Изделие А\t999 999 999 999 999 999,123456\t0\t5,5\t20\tда\r\nИзделие Б\t\t\t\t\tнет\r\n',
      analysis,
    );
    expect(parsed.errors).toEqual([]);
    expect(parsed.rows[0]).toMatchObject({
      revenue: '999999999999999999.123456',
      rawMaterialCost: '0',
      salesVolume: '5.5',
      inProductionPlan: true,
      financialEvidence: { period: analysis.financialPeriod },
    });
    expect(parsed.rows[1]).toMatchObject({
      revenue: null,
      rawMaterialCost: null,
      inProductionPlan: false,
    });
  });
  it('handles Excel quoting and an optional heading row without losing names', () => {
    const text = 'Название\tВыручка\tСырьё\n"Основание ""Стандарт""\n800"\t1 200,50 ₽\t700';
    const parsed = parseExcelProducts(text, analysis, true);
    expect(parsed.errors).toEqual([]);
    expect(parsed.rows[0]).toMatchObject({ name: 'Основание "Стандарт" 800', revenue: '1200.50' });
  });
  it('reports the row and column of invalid data instead of treating formulas as numbers', () => {
    const parsed = parseExcelProducts('Изделие\t=SUM(A1:A2)\t-20\t1\t2\tвозможно', analysis);
    expect(parsed.errors).toHaveLength(3);
    expect(parsed.errors[0]).toContain('Строка 1, «Выручка»');
    expect(parsed.errors[2]).toContain('«В плане»');
  });
  it('rejects unmatched quotes and oversized ranges before any save', () => {
    expect(parseExcelProducts('"Изделие\t100\t20', analysis).errors[0]).toContain(
      'не закрыты кавычки',
    );
    expect(
      parseExcelProducts(Array(101).fill('Изделие\t100\t20').join('\n'), analysis).errors[0],
    ).toContain('100 строк');
  });
});
