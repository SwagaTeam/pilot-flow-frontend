import { RouterLink } from '@angular/router';
import { TuiButton, TuiIcon } from '@taiga-ui/core';
import { TuiTable } from '@taiga-ui/addon-table';
import { scoringFields } from '../shared/scoring-fields';
import { Component, computed, inject, resource, signal } from '@angular/core';
import { AnalysisStore } from '../core/store';
import { RuleSet } from '../core/models';
import { DecimalPipe } from '../shared/format';

const ruleNames: Record<string, string> = {
  REVENUE_MINIMUM: 'Какая доля выручки допускается',
  DURATION_MAXIMUM: 'Какой срок изготовления допускается',
  LABOR_DESCENDING: 'Как оценивается трудоёмкость',
  DENSE_RANK: 'Что происходит при одинаковых значениях',
  COMPARISON_POOL: 'Какие потоки сравниваются',
  MAXIMUM_MARGIN_SCORE: 'Наибольшая маржинальность',
  ZERO_MARGIN: 'Маржинальность равна нулю',
  GROWTH_AT_TEN: 'Прогноз роста ровно 10 %',
  LOAD_AT_FIFTY: 'Границы оценки загрузки',
  NEGATIVE_GROWTH: 'Прогнозируется снижение продаж',
  NEGATIVE_MAXIMUM_MARGIN: 'Все сравниваемые потоки убыточны',
  DOCUMENTED_OMISSIONS: 'На предприятии нет нужных учётных данных',
  INCOMPLETE_RANKING: 'Данных пока недостаточно',
  CYCLE_DIFFERENCE: 'Насколько может отличаться время изготовления',
};

const baseScale = [
  {
    name: 'Доля выручки',
    example: 3,
    rows: [
      { condition: 'Самая высокая доля', points: 3 },
      { condition: 'Вторая по величине доля', points: 2 },
      { condition: 'Третье место и ниже', points: 1 },
    ],
  },
  {
    name: 'Маржинальность',
    example: 1.5,
    rows: [
      { condition: 'Самая высокая, не ниже 0 %', points: 3 },
      { condition: 'От 0 % включительно, ниже максимума', points: 1.5 },
      { condition: 'Ниже 0 %, если есть безубыточный поток', points: 1 },
    ],
  },
  {
    name: 'Прогноз роста продаж',
    example: 1,
    rows: [
      { condition: 'Больше 30 %', points: 1.5 },
      { condition: 'От 10 до 30 % включительно', points: 1 },
      { condition: 'От 0 % до 10 %, не включая 10 %', points: 0.5 },
    ],
  },
  {
    name: 'Загрузка',
    example: 2,
    rows: [
      { condition: 'Больше 80 %', points: 1 },
      { condition: 'От 50 до 80 % включительно', points: 2 },
      { condition: 'Меньше 50 %', points: 3 },
    ],
  },
  {
    name: 'Тип производства',
    example: 3,
    rows: [
      { condition: 'Крупносерийное', points: 3 },
      { condition: 'Среднесерийное', points: 2 },
      { condition: 'Мелкосерийное', points: 1 },
      { condition: 'Проектное', points: 0 },
    ],
  },
  {
    name: 'Трудоёмкость',
    example: 0.5,
    rows: [
      { condition: 'Самая высокая трудоёмкость', points: 3 },
      { condition: 'Вторая по величине трудоёмкость', points: 2 },
      { condition: 'Третье место и ниже', points: 0.5 },
    ],
  },
];

const policyTopics = [
  {
    title: 'Какие потоки участвуют в сравнении',
    codes: ['REVENUE_MINIMUM', 'DURATION_MAXIMUM', 'COMPARISON_POOL', 'CYCLE_DIFFERENCE'],
  },
  {
    title: 'Как учитываются пограничные значения',
    codes: ['MAXIMUM_MARGIN_SCORE', 'ZERO_MARGIN', 'GROWTH_AT_TEN', 'LOAD_AT_FIFTY'],
  },
  {
    title: 'Как определяются места в рейтинге',
    codes: ['LABOR_DESCENDING', 'DENSE_RANK', 'DOCUMENTED_OMISSIONS', 'INCOMPLETE_RANKING'],
  },
];

@Component({
  selector: 'pf-rules',
  imports: [RouterLink, TuiButton, TuiIcon, TuiTable, DecimalPipe],
  styleUrl: './rules.scss',
  templateUrl: './rules.html',
})
export class RulesPage {
  private readonly store = inject(AnalysisStore);
  readonly baseVersion = 'fck-2026-mr11-v2';
  readonly analysisRules = computed(() => this.store.version()?.rulesVersion);
  readonly catalog = resource({
    params: () => this.analysisRules() ?? (this.store.busy() ? undefined : this.baseVersion),
    loader: async ({ params: version }) => {
      const { data } = await this.store.api.get<RuleSet>(`/rules/${encodeURIComponent(version)}`);
      return data;
    },
  });
  readonly highlightExample = signal(false);
  readonly scale = baseScale;
  readonly exampleTotal = baseScale.reduce((sum, group) => sum + group.example, 0);
  readonly names = ruleNames;
  private readonly policies = computed(() => this.catalog.value()?.policies ?? []);
  readonly exceptions = computed(() =>
    this.policies().filter((policy) => policy.status === 'unresolved'),
  );
  readonly topics = computed(() => {
    const policies = this.policies().filter((policy) => policy.status !== 'unresolved');
    const groups = policyTopics.map(({ title, codes }) => ({
      title,
      policies: policies.filter(({ code }) => codes.includes(code)),
    }));
    const other = policies.filter(
      ({ code }) => !policyTopics.some(({ codes }) => codes.includes(code)),
    );
    return [...groups, { title: 'Другие правила', policies: other }].filter(
      (group) => group.policies.length,
    );
  });
  readonly canEdit = this.store.api.session.canEditScoring;
  readonly formulas = computed(() => {
    const policies = this.policies();
    return scoringFields.flatMap((field) => {
      const policy = policies.find(({ code }) => code === field.id);
      return policy ? [{ ...field, expression: policy.description }] : [];
    });
  });
}
