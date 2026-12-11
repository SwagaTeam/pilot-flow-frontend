import { AnalysisStore } from '../core/store';
import { RouterLink } from '@angular/router';
import { Component, inject, input } from '@angular/core';
import { Issue } from '../core/models';

@Component({
  selector: 'pf-issues',
  imports: [RouterLink],
  template: `@for (issue of issues(); track $index) {
    <div
      class="callout"
      [class.warning]="issue.severity === 'warning'"
      [class.danger]="issue.severity === 'error'"
    >
      @if (field(issue); as field) {
        <small>{{ field }}</small>
      }
      <strong>{{ issue.message }}</strong>
      @if (issue.suggestion) {
        <p>{{ issue.suggestion }}</p>
      }
      @if (target(issue); as target) {
        <a [routerLink]="target">{{ action(issue) }} →</a>
      }
    </div>
  }`,
})
export class Issues {
  readonly store = inject(AnalysisStore);
  field(issue: Issue): string {
    const labels: Record<string, string> = {
      financialEvidence: 'Источник финансовых данных и период',
      durationEvidence: 'Источник срока изготовления и дата проверки',
      planEvidence: 'Источник производственного плана и период',
      salesGrowthEvidence: 'Источник прогноза продаж и период',
      loadEvidence: 'Источник загрузки и дата оценки',
      productionTypeEvidence: 'Кто определил тип производства и когда',
      laborEvidence: 'Источник трудозатрат и период',
      confirmationEvidence: 'Подтверждение группы продукции',
      revenueEvidence: 'Источник общей выручки',
    };
    return (
      issue.path
        .split('/')
        .map((part) => labels[part])
        .find(Boolean) ?? ''
    );
  }
  action(issue: Issue): string {
    const id = issue.entityId;
    if (
      issue.path.startsWith('/data') &&
      id &&
      this.store.products().some((product) => product.id === id)
    )
      return `Проверить изделие: ${this.store.productName(id)}`;
    if (issue.path.startsWith('/metrics'))
      return id
        ? `Заполнить показатели: ${this.store.familyName(id)}`
        : 'Открыть показатели потоков';
    if (issue.path.startsWith('/products'))
      return id
        ? `Проверить изделие: ${this.store.productName(id)}`
        : 'Открыть продукцию и выручку';
    if (issue.path.startsWith('/families/marginIncome'))
      return 'Проверить выручку и сырьевые затраты';
    if (issue.path.startsWith('/families'))
      return id ? `Проверить группу: ${this.store.familyName(id)}` : 'Открыть группы продукции';
    if (issue.path.startsWith('/protocol')) return 'Заполнить протокол';
    if (issue.path.startsWith('/selection')) return 'Проверить выбор потока';
    return 'Открыть сведения о предприятии';
  }
  readonly issues = input<Issue[]>([]);
  target(issue: Issue): string | null {
    const id = issue.entityId;
    if (
      issue.path.startsWith('/data') &&
      id &&
      this.store.products().some((product) => product.id === id)
    )
      return `/products/${id}`;
    if (issue.path.startsWith('/metrics')) return id ? `/metrics/${id}` : '/comparison';
    if (issue.path.startsWith('/products')) return id ? `/products/${id}` : '/products';
    if (issue.path.startsWith('/families/marginIncome')) return '/products';
    if (issue.path.startsWith('/families')) return id ? `/families/${id}` : '/families';
    if (issue.path.startsWith('/selection')) return '/selection';
    if (issue.path.startsWith('/protocol')) return '/protocol';
    if (issue.path.startsWith('/data')) return '/preparation';
    return null;
  }
}

@Component({
  selector: 'pf-page-heading',
  template: `<div class="page-heading">
    <h1>{{ title() }}</h1>
    <p>{{ subtitle() }}</p>
  </div>`,
})
export class PageHeading {
  readonly title = input.required<string>();
  readonly subtitle = input('');
}
