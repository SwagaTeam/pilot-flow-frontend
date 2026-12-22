import { AnalysisStore } from '../core/store';
import { Router, RouterLink } from '@angular/router';
import { Component, computed, inject, input } from '@angular/core';
import { Issue } from '../core/models';
import { TuiNotification, TuiTitle } from '@taiga-ui/core';
import { TuiHeader } from '@taiga-ui/layout';

@Component({
  selector: 'pf-issues',
  imports: [RouterLink, TuiNotification],
  template: `@if (issues().length) {
    <div tuiNotification size="m" [appearance]="appearance()" class="callout">
      <div>
        <strong>{{ heading() }}</strong>
        @if (missingProductData()) {
          <p>Заполните значение или укажите источник с датой или периодом.</p>
        }
        <ul class="issue-list">
          @for (group of groups(); track $index) {
            @let issue = group.issue;
            <li>
              @if (issue.code === 'FAMILY_NOT_CONFIRMED') {
                Проверьте состав группы, её маршрут, начало и конец потока. Подтвердите состав в
                карточке группы.
              } @else if (issue.code === 'FAMILIES_REQUIRED') {
                Объедините изделия с одинаковым маршрутом в группы.
              } @else if (issue.code === 'PRODUCT_NOT_ASSIGNED') {
                Выберите группу для каждого изделия.
              } @else if (issue.code === 'FIELD_REQUIRED' && issue.suggestion) {
                {{ issue.suggestion }}
              } @else if (issue.code === 'PRODUCT_FIELD_MISSING') {
                <span>{{ field(issue) || 'Данные изделия' }}</span>
              } @else {
                @if (field(issue); as field) {
                  <strong>{{ field }}: </strong>
                }
                {{ issue.message }}
                @if (issue.suggestion) {
                  <small>{{ issue.suggestion }}</small>
                }
              }
              @for (link of group.links; track link.path) {
                <a [routerLink]="link.path">{{ link.title }} →</a>
              }
            </li>
          }
        </ul>
      </div>
    </div>
  }`,
})
export class Issues {
  readonly store = inject(AnalysisStore);
  private readonly router = inject(Router);
  readonly groups = computed(() => {
    const groups = new Map<string, { issue: Issue; links: { path: string; title: string }[] }>();
    for (const issue of this.issues()) {
      const path = this.target(issue);
      const key = JSON.stringify([
        issue.code,
        issue.path,
        issue.message,
        issue.suggestion,
        issue.severity,
        path ? null : issue.entityId,
      ]);
      if (!groups.has(key)) groups.set(key, { issue, links: [] });
      const group = groups.get(key)!;
      if (path && !group.links.some((link) => link.path === path)) {
        group.links.push({ path, title: this.action(issue) });
      }
    }
    return [...groups.values()];
  });
  readonly appearance = computed(() =>
    this.issues().some((issue) => issue.severity === 'error')
      ? 'negative'
      : this.issues().some((issue) => issue.severity === 'warning')
        ? 'warning'
        : 'info',
  );
  readonly missingProductData = computed(() =>
    this.issues().some((issue) => issue.code === 'PRODUCT_FIELD_MISSING'),
  );
  field(issue: Issue): string {
    const labels: Record<string, string> = {
      salesVolume: 'Объём продаж',
      salesQuantity: 'Количество проданной продукции',
      revenue: 'Выручка',
      rawMaterialCost: 'Затраты на сырьё и материалы',
      calendarDurationDays: 'Срок изготовления',
      inProductionPlan: 'Включение в производственный план',
      unitCode: 'Единица измерения',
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
    if (id && issue.code === 'PRODUCT_NOT_ASSIGNED') return this.store.productName(id);
    if (id && issue.path === '/products/route')
      return 'Указать порядок изготовления — ' + this.store.productName(id);
    if (id && issue.code === 'FAMILY_NOT_CONFIRMED') return this.store.familyName(id);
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
  readonly heading = input('Проверьте следующие данные');
  readonly issues = input<Issue[]>([]);
  target(issue: Issue): string | null {
    const target = this.destination(issue);
    return target === this.router.url.split('?')[0] ? null : target;
  }
  private destination(issue: Issue): string | null {
    const id = issue.entityId;
    if (id && issue.code === 'PRODUCT_NOT_ASSIGNED') return `/assignments/${id}`;
    if (id && issue.path === '/products/route') return `/routes/${id}`;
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
  imports: [TuiHeader, TuiTitle],
  template: `<header tuiHeader="h4" class="page-heading">
    <hgroup tuiTitle>
      <h1>{{ title() }}</h1>
      @if (subtitle()) {
        <p tuiSubtitle>{{ subtitle() }}</p>
      }
    </hgroup>
  </header>`,
})
export class PageHeading {
  readonly title = input.required<string>();
  readonly subtitle = input('');
}
