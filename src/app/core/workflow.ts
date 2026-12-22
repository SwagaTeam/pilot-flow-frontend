export interface WorkbookStep {
  number: number;
  title: string;
  description: string;
  path: string;
  sections: { path: string; label: string }[];
}

export const workbookSteps: WorkbookStep[] = [
  {
    number: 1,
    title: 'О предприятии',
    description: 'Название, выручка и периоды',
    path: '/preparation',
    sections: [],
  },
  {
    number: 2,
    title: 'Продукция и выручка',
    description: 'Перечень изделий и исходные числа',
    path: '/products',
    sections: [],
  },
  {
    number: 3,
    title: 'Потоки продукции',
    description: 'Операции и группы изделий',
    path: '/operations',
    sections: [
      { path: '/operations', label: '1. Список операций' },
      { path: '/routes', label: '2. Порядок изготовления' },
      { path: '/families', label: '3. Группы продукции' },
    ],
  },
  {
    number: 4,
    title: 'Показатели и баллы',
    description: 'Заполнить и сравнить потоки',
    path: '/comparison',
    sections: [
      { path: '/comparison', label: 'Показатели и баллы' },
      { path: '/admission', label: 'Какие потоки участвуют' },
      { path: '/rules', label: 'Как считаются баллы' },
    ],
  },
  {
    number: 5,
    title: 'Выбор потока',
    description: 'Выбрать поток и объяснить решение',
    path: '/selection',
    sections: [],
  },
  {
    number: 6,
    title: 'Протокол и печать',
    description: 'Подготовить документы для подписания',
    path: '/documents',
    sections: [
      { path: '/protocol', label: '1. Заполнить протокол' },
      { path: '/documents', label: '2. Проверить и скачать' },
      { path: '/validation', label: 'Что осталось заполнить' },
    ],
  },
];

export function stepForUrl(url: string): WorkbookStep | undefined {
  const [, section, detail] = url.split(/[/?#]/);
  const step = {
    preparation: 1,
    products: 2,
    operations: 3,
    routes: 3,
    families: 3,
    assignments: 3,
    comparison: 4,
    metrics: 4,
    admission: 4,
    rules: 4,
    selection: 5,
    documents: 6,
    protocol: 6,
    validation: 6,
    matrix: detail === 'selection' ? 5 : 3,
  }[section];
  return workbookSteps.find((item) => item.number === step);
}
