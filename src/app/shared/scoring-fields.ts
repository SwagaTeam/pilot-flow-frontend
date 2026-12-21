import type { ScoringFormulas } from '../core/models';

export const scoringFields = [
  {
    id: 'revenueShare',
    label: 'Доля выручки',
    help: 'rank — место по доле, value — доля в процентах.',
  },
  {
    id: 'margin',
    label: 'Маржинальность',
    help: 'value — маржинальность потока, best — наибольшая маржинальность в процентах.',
  },
  { id: 'salesGrowth', label: 'Прогноз роста продаж', help: 'value — рост продаж в процентах.' },
  { id: 'load', label: 'Загрузка', help: 'value — загрузка в процентах.' },
  {
    id: 'productionType',
    label: 'Тип производства',
    help: 'type — код типа: 3 — крупносерийное, 2 — среднесерийное, 1 — мелкосерийное, 0 — проектное.',
  },
  {
    id: 'labor',
    label: 'Трудоёмкость',
    help: 'rank — место по трудоёмкости, value — часы на единицу продукции.',
  },
  {
    id: 'total',
    label: 'Итоговый балл',
    help: 'Используйте баллы за отдельные критерии. Вместо пропущенной оценки подставляется 0.',
  },
] as const satisfies readonly { id: keyof ScoringFormulas; label: string; help: string }[];
