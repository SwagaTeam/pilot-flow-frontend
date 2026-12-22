import { TuiNotification, TuiButton, TuiDialogService } from '@taiga-ui/core';
import { TuiTable } from '@taiga-ui/addon-table';
import { TuiBadge, TuiTabs } from '@taiga-ui/kit';
import {
  Component,
  computed,
  inject,
  signal,
  viewChild,
  TemplateRef,
  DestroyRef,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AnalysisStore } from '../core/store';
import { CriterionScore, FamilyEvaluation } from '../core/models';
import { DecimalPipe, criterionNames, formatDecimal } from '../shared/format';
import { PageHeading, Issues } from '../shared/ui';
import { Subscription } from 'rxjs';

@Component({
  selector: 'pf-evaluation',
  imports: [
    TuiNotification,
    TuiButton,
    TuiTable,
    TuiBadge,
    TuiTabs,
    RouterLink,
    DecimalPipe,
    PageHeading,
    Issues,
  ],
  templateUrl: './evaluation.html',
})
export class EvaluationPage {
  readonly store = inject(AnalysisStore);
  readonly kind = inject(ActivatedRoute).snapshot.data['kind'] as
    'admission' | 'comparison' | 'validation';
  readonly explanations = signal<FamilyEvaluation | null>(null);
  readonly dialog = viewChild.required<TemplateRef<unknown>>('scoreDialog');
  private readonly dialogs = inject(TuiDialogService);
  private readonly destroyRef = inject(DestroyRef);
  private explanationDialog?: Subscription;
  readonly criterionNames = criterionNames;
  readonly view = signal<'data' | 'scores'>('data');
  readonly rows = this.store.rankedFamilies;
  readonly checks = computed(() => {
    const issues = this.store.validation()?.issues ?? [];
    return [
      { title: 'Исправьте ошибки', items: issues.filter((issue) => issue.severity === 'error') },
      {
        title: 'Проверьте предупреждения',
        items: issues.filter((issue) => issue.severity === 'warning'),
      },
      { title: 'Пояснения', items: issues.filter((issue) => issue.severity === 'info') },
    ];
  });
  readonly columns: { key: CriterionScore['criterion']; title: string; percent: boolean }[] = [
    { key: 'revenueShare', title: 'Доля выручки', percent: true },
    { key: 'margin', title: 'Маржинальность', percent: true },
    { key: 'salesGrowth', title: 'Рост продаж', percent: true },
    { key: 'load', title: 'Загрузка', percent: true },
    { key: 'productionType', title: 'Тип производства', percent: false },
    { key: 'labor', title: 'Трудоёмкость', percent: false },
  ];
  readonly scoreRows = computed(() =>
    this.rows().map((family) => ({
      family,
      cells: this.columns.map((column) =>
        family.scores.find((score) => score.criterion === column.key),
      ),
    })),
  );

  remainingTasks(): { path: string; label: string }[] {
    const tasks: { path: string; label: string }[] = [];
    const unconfirmed = this.store.families().filter((family) => !family.data.confirmed).length;
    if (unconfirmed)
      tasks.push({
        path: '/families',
        label: `Подтвердить состав и границы групп: ${unconfirmed}`,
      });
    if (
      this.store
        .products()
        .some((product) => !product.data.isOther && !this.store.familyOf(product.id))
    ) {
      tasks.push({ path: '/families', label: 'Распределить все изделия по группам' });
    }
    if (this.rows().some((family) => family.admission === 'unknown')) {
      tasks.push({
        path: '/admission',
        label: 'Проверить выручку, срок изготовления и производственный план',
      });
    }
    for (const family of this.rows().filter((family) => family.admission === 'admitted')) {
      if (
        family.scores.some((score) =>
          ['missing', 'provisional', 'unresolved'].includes(score.status),
        )
      ) {
        tasks.push({
          path: `/metrics/${family.familyId}`,
          label: `Проверить показатели: ${this.store.familyName(family.familyId)}`,
        });
      }
    }
    if (this.store.evaluation()?.issues.some((issue) => issue.severity === 'error')) {
      tasks.push({ path: '/validation', label: 'Открыть список ошибок' });
    }
    return tasks;
  }

  omitted(score: CriterionScore): boolean {
    return score.issues.some((issue) => issue.code === 'CRITERION_OMITTED');
  }

  unit(score: CriterionScore): string {
    if (score.unit === 'type') return '';
    return score.unit
      .replace('h/', 'ч/')
      .replace('piece', 'шт.')
      .replace('ton', 'т')
      .replace('kg', 'кг');
  }

  closeDetails(): void {
    this.explanationDialog?.unsubscribe();
    this.explanations.set(null);
  }

  showDetails(family: FamilyEvaluation): void {
    this.explanations.set(family);
    this.explanationDialog = this.dialogs
      .open(this.dialog(), {
        label: 'Как получился итоговый балл',
        size: 'l',
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({ complete: () => this.explanations.set(null) });
  }

  admission(value: FamilyEvaluation['admission']): string {
    const labels = {
      admitted: 'Допущен',
      excluded: 'Не допущен',
      unknown: 'Нужна проверка',
    };
    return labels[value];
  }

  scoreDescription(score: CriterionScore): string {
    switch (score.status) {
      case 'missing':
        return 'Нет данных';
      case 'unresolved':
        return 'Не определено';
      case 'notApplicable':
        return this.omitted(score) ? 'Пропуск с причиной' : 'Не участвует';
      default:
        return score.criterion === 'productionType'
          ? score.explanation
          : score.value === null
            ? 'Нет данных'
            : formatDecimal(score.value);
    }
  }
}
