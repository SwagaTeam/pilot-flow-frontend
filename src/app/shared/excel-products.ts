import { ProductInput, AnalysisInput } from '../core/models';
import { emptyProduct } from '../core/model-defaults';
import { normalizeDecimalInput } from './decimal-input';

export interface ProductPaste {
  rows: ProductInput[];
  errors: string[];
}

/** Excel's clipboard is tab-separated, with CSV-style quoting for multiline cells. */
export function readCells(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [],
    cell = '',
    quoted = false;
  const source = text.replace(/\r\n?/g, '\n');
  for (let index = 0; index < source.length; index++) {
    const character = source[index];
    if (character === '"' && quoted && source[index + 1] === '"') {
      cell += '"';
      index++;
    } else if (character === '"' && (quoted || cell === '')) quoted = !quoted;
    else if (!quoted && (character === '\t' || character === '\n')) {
      row.push(cell);
      cell = '';
      if (character === '\n') {
        rows.push(row);
        row = [];
      }
    } else cell += character;
  }
  if (quoted) throw new Error('В таблице не закрыты кавычки. Скопируйте ячейки из Excel ещё раз.');
  row.push(cell);
  rows.push(row);
  return rows;
}

export function parseExcelProducts(
  text: string,
  analysis: AnalysisInput,
  header = false,
): ProductPaste {
  const result: ProductPaste = { rows: [], errors: [] };
  let cells: string[][];
  try {
    cells = readCells(text);
  } catch (error) {
    return { rows: [], errors: [(error as Error).message] };
  }
  const body = cells
    .map((values, index) => ({ values, line: index + 1 }))
    .filter((row) => row.values.some((value) => value.trim()));
  if (header) body.shift();
  if (!body.length) result.errors.push('Вставьте строки с продукцией.');
  if (body.length > 100)
    return {
      rows: [],
      errors: ['За один раз можно добавить до 100 строк. Разделите таблицу на части.'],
    };

  for (const { values, line } of body) {
    const label = `Строка ${line}`;
    if (values.length < 3 || values.length > 6) {
      result.errors.push(`${label}: нужно от 3 до 6 столбцов в указанном порядке.`);
      continue;
    }
    const product = emptyProduct(analysis);
    product.name = values[0].trim().replace(/\s+/g, ' ');
    if (!product.name || product.name.length > 300)
      result.errors.push(`${label}: название должно содержать от 1 до 300 символов.`);
    for (const [column, key, title] of [
      [1, 'revenue', 'Выручка'],
      [2, 'rawMaterialCost', 'Затраты на сырьё'],
      [3, 'salesVolume', 'Объём продаж'],
      [4, 'calendarDurationDays', 'Срок изготовления'],
    ] as const) {
      const value = normalizeDecimalInput((values[column] ?? '').replace(/\s*(₽|руб\.?)$/iu, ''));
      product[key] = value || null;
      if (value && !/^(0|[1-9][0-9]{0,17})(\.[0-9]{1,6})?$/.test(value)) {
        result.errors.push(
          `${label}, «${title}»: укажите неотрицательное число, до 6 знаков после запятой.`,
        );
      }
    }
    const plan = (values[5] ?? '').trim().toLocaleLowerCase('ru');
    if (['да', 'в плане'].includes(plan)) product.inProductionPlan = true;
    else if (['нет', 'не в плане'].includes(plan)) product.inProductionPlan = false;
    else if (plan && !['неизвестно', 'нет данных', '—'].includes(plan))
      result.errors.push(`${label}, «В плане»: укажите «да», «нет» или оставьте ячейку пустой.`);
    result.rows.push(product);
  }
  return result;
}

export function writeCells(rows: string[][]): string {
  return rows
    .map((row) =>
      row
        .map((cell) => (/["\r\n\t]/.test(cell) ? '"' + cell.replaceAll('"', '""') + '"' : cell))
        .join('\t'),
    )
    .join('\n');
}
