import {
  Component,
  computed,
  inject,
  signal,
  viewChild,
  ElementRef,
  afterRenderEffect,
} from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AnalysisStore } from '../core/store';
import { CriterionScore, FamilyEvaluation } from '../core/models';
import { DecimalPipe, criterionNames, formatDecimal } from '../shared/format';
import { PageHeading, Issues } from '../shared/ui';

@Component({
  selector: 'pf-evaluation',
  imports: [RouterLink, DecimalPipe, PageHeading, Issues],
  templateUrl: './evaluation.html',
})
export class EvaluationPage {
  readonly store = inject(AnalysisStore);
  readonly kind = inject(ActivatedRoute).snapshot.data['kind'] as
    'admission' | 'comparison' | 'validation';
  readonly explanations = signal<FamilyEvaluation | null>(null);
  readonly dialog = viewChild<ElementRef<HTMLDialogElement>>('scoreDialog');
  readonly criterionNames = criterionNames;
  readonly view = signal<'data' | 'scores'>('data');
  readonly rows = computed(() =>
    [...(this.store.evaluation()?.families ?? [])].sort(
      (first, second) =>
        Number(first.admission === 'excluded') - Number(second.admission === 'excluded') ||
        (first.rank ?? Number.MAX_SAFE_INTEGER) - (second.rank ?? Number.MAX_SAFE_INTEGER),
    ),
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
      tasks.push({ path: '/products', label: 'Сверить общую выручку с продукцией' });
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

  constructor() {
    afterRenderEffect(() => {
      const dialog = this.dialog()?.nativeElement;
      if (dialog && !dialog.open) dialog.showModal();
    });
  }

  closeDetails(): void {
    this.dialog()?.nativeElement.close();
    this.explanations.set(null);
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
