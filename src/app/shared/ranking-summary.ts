import { FamilyEvaluation } from '../core/models';

const labels = {
  revenueShare: 'доля выручки',
  margin: 'маржинальность',
  salesGrowth: 'рост продаж',
  load: 'загрузка',
  productionType: 'тип производства',
  labor: 'трудоёмкость',
};

export function rankingSummary(
  families: FamilyEvaluation[],
  name: (id: string) => string,
  id?: string,
): string {
  const ranked = families.filter((f) => f.rank !== null).sort((a, b) => a.rank! - b.rank!);
  const target = id ? ranked.find((f) => f.familyId === id) : ranked[0];
  if (target === undefined) return '';
  const other = ranked.find((f) => f !== target);
  const provisional = target.isProvisional || other?.isProvisional;
  const result = [
    (provisional ? 'Предварительно. ' : '') +
      name(target.familyId) +
      ' занимает место №' +
      target.rank +
      '.',
  ];
  if (other)
    result.push(
      (target.rank === other.rank ? 'Делит место с потоком ' : 'Сравнение с потоком ') +
        name(other.familyId) +
        ' (место №' +
        other.rank +
        ').',
    );
  const groups: string[][] = [[], [], [], []];
  for (const item of target.scores) {
    const peer = other?.scores.find((s) => s.criterion === item.criterion);
    const label = labels[item.criterion];
    if (item.score === null || (other && peer?.score == null)) {
      groups[3].push(label);
      continue;
    }
    const diff = Number(item.score) - Number(peer?.score ?? item.score);
    groups[diff > 0 ? 0 : diff < 0 ? 1 : 2].push(
      label + ' (' + item.score + (other ? ' против ' + peer?.score : '') + ')',
    );
  }
  groups.forEach((items, i) => {
    if (items.length)
      result.push(
        [
          'Больше баллов',
          'Меньше баллов',
          other ? 'Поровну' : 'Баллы по критериям',
          'Нет оценки для сравнения',
        ][i] +
          ': ' +
          items.join(', ') +
          '.',
      );
  });
  return result.join(' ');
}
