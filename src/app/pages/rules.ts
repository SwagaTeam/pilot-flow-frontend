import { Component, inject, signal } from '@angular/core';
import { AnalysisStore } from '../core/store';
import { RuleSet } from '../core/models';
import { PageHeading } from '../shared/ui';

const ruleNames: Record<string, string> = {
  revenueShare: 'Доля выручки',
  margin: 'Маржинальность',
  salesGrowth: 'Прогноз роста продаж',
  load: 'Загрузка',
  productionType: 'Тип производства',
  labor: 'Трудоёмкость',
  total: 'Итоговый балл',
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

@Component({
  selector: 'pf-rules',
  imports: [PageHeading],
  template: `
    <pf-page-heading
      title="Как считаются баллы"
      subtitle="Итоговый балл определяет место потока в рейтинге. Правила зависят от версии анализа."
    />
    @if (rules(); as rules) {
      @if (rules.version === 'fck-2026-mr11-v2') {
        <div class="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Что сравниваем</th>
                <th>Как назначаются баллы</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Доля выручки</td>
                <td>Наибольшая доля — 3; следующая — 2; остальные участвующие потоки — 1.</td>
              </tr>
              <tr>
                <td>Маржинальность</td>
                <td>
                  Наибольшая неотрицательная — 3; прочая неотрицательная — 1,5; отрицательная — 1.
                  Случай общего убытка требует уточнения.
                </td>
              </tr>
              <tr>
                <td>Прогноз роста продаж</td>
                <td>
                  Больше 30 % — 1,5; от 10 до 30 % включительно — 1; от 0 до 10 % — 0,5, без правой
                  границы.
                </td>
              </tr>
              <tr>
                <td>Загрузка</td>
                <td>Больше 80 % — 1; от 50 до 80 % включительно — 2; меньше 50 % — 3.</td>
              </tr>
              <tr>
                <td>Тип производства</td>
                <td>Крупносерийное — 3; среднесерийное — 2; мелкосерийное — 1; проектное — 0.</td>
              </tr>
              <tr>
                <td>Трудоёмкость</td>
                <td>
                  Наибольшая — 3; следующая — 2; остальные — 0,5. Большая трудоёмкость получает
                  больше баллов по таблице 2 методики.
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      }
      <h2>Пояснения и особые случаи</h2>
      <p class="muted">
        Часть границ в исходном документе неоднозначна. Ниже указано, какие уточнения используются в
        этом анализе и какие случаи требуют решения эксперта.
      </p>
      @for (policy of rules.policies; track policy.code) {
        <div class="callout" [class.warning]="policy.status === 'unresolved'">
          <strong>{{ names[policy.code] || 'Уточнение методики' }}</strong>
          <p>{{ policy.description.replaceAll('missingReason', '«Причина отсутствия данных»') }}</p>
          <small>{{
            policy.status === 'source'
              ? 'Правило из методики'
              : policy.status === 'proposed'
                ? 'Уточнение, принятое для расчёта'
                : 'Требует решения эксперта; окончательный рейтинг блокируется'
          }}</small>
        </div>
      }
      <details class="help-details">
        <summary>Источник и версия правил этого анализа</summary>
        <p>{{ rules.source }}</p>
        <small>{{ rules.version }}</small>
      </details>
    }
  `,
})
export class RulesPage {
  private readonly store = inject(AnalysisStore);
  readonly rules = signal<RuleSet | null>(null);
  readonly names = ruleNames;
  constructor() {
    void this.load();
  }
  private async load(): Promise<void> {
    try {
      this.rules.set(
        (
          await this.store.api.get<RuleSet>(
            `/rules/${encodeURIComponent(this.store.version()!.rulesVersion)}`,
          )
        ).data,
      );
    } catch (error) {
      this.store.report(error);
    }
  }
}
