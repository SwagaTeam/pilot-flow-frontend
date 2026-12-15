import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TuiButton } from '@taiga-ui/core';
import { TuiTextarea } from '@taiga-ui/kit';
import { ApiError, PilotApi } from '../core/api';
import { UnsavedChanges } from '../core/unsaved-changes';
import { PageHeading } from '../shared/ui';

const path = '/admin/scoring-rules';

const fields = [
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
    help: 'Здесь используются баллы по критериям. Расшифровка имён есть в подсказке «Как записывать формулы». При подсчёте суммы пропущенная оценка подставляется как 0.',
  },
] as const;

type Criterion = (typeof fields)[number]['id'];
type Formulas = Record<Criterion, string>;

interface ScoringRuleVersion {
  version: string;
  formulas: Formulas;
}

@Component({
  selector: 'pf-scoring-admin',
  imports: [FormsModule, PageHeading, TuiButton, TuiTextarea],
  templateUrl: './scoring-admin.html',
  styles: `
    .formula-help pre {
      white-space: pre-wrap;
      overflow-wrap: anywhere;
    }
    .formula-variables {
      display: grid;
      grid-template-columns: max-content 1fr;
      gap: 0.375rem 1rem;
    }
    .formula-variables dd {
      margin: 0;
    }
  `,
})
export class ScoringAdminPage {
  private readonly api = inject(PilotApi);
  readonly changes = inject(UnsavedChanges);
  readonly fields = fields;
  readonly current = signal<ScoringRuleVersion | null>(null);
  readonly formulas = signal<Formulas | null>(null);
  readonly loading = signal(false);
  readonly publishing = signal(false);
  readonly error = signal('');
  readonly feedback = signal('');
  readonly fieldErrors = signal<Partial<Formulas>>({});
  readonly stale = signal(false);
  readonly canPublish = computed(() => {
    const formulas = this.formulas();
    return (
      !!formulas &&
      fields.every(({ id }) => formulas[id].trim().length > 0) &&
      this.changes.dirty() &&
      !this.stale()
    );
  });
  confirmed = false;

  constructor() {
    void this.load();
  }

  async load(): Promise<void> {
    this.loading.set(true);
    this.error.set('');
    this.feedback.set('');
    try {
      const { data } = await this.api.get<ScoringRuleVersion>(path);
      this.setCurrent(data);
      this.stale.set(false);
    } catch (error) {
      this.report(error);
    } finally {
      this.loading.set(false);
    }
  }

  edit(criterion: Criterion, value: string): void {
    const current = this.current();
    const formulas = this.formulas();
    if (!current || !formulas) return;
    const updated = { ...formulas, [criterion]: value };
    this.formulas.set(updated);
    this.changes.dirty.set(fields.some(({ id }) => updated[id] !== current.formulas[id]));
    this.fieldErrors.update((errors) => ({ ...errors, [criterion]: undefined }));
    this.feedback.set('');
    this.confirmed = false;
  }

  async publish(): Promise<void> {
    const current = this.current();
    const formulas = this.formulas();
    if (!current || !formulas || !this.canPublish() || !this.confirmed || this.publishing()) return;
    this.error.set('');
    this.fieldErrors.set({});
    this.publishing.set(true);
    try {
      const { data } = await this.api.write<ScoringRuleVersion>('PUT', path, {
        version: current.version,
        formulas,
      });
      this.setCurrent(data);
      this.feedback.set(
        'Формулы опубликованы. Новые версии анализа будут использовать эти правила.',
      );
    } catch (error) {
      this.report(error);
    } finally {
      this.publishing.set(false);
    }
  }

  private setCurrent(data: ScoringRuleVersion): void {
    this.current.set(data);
    this.formulas.set({ ...data.formulas });
    this.changes.dirty.set(false);
    this.fieldErrors.set({});
    this.confirmed = false;
  }

  private report(error: unknown): void {
    if (error instanceof ApiError && error.status === 403) {
      this.error.set('У этой учётной записи нет доступа к настройке формул.');
    } else if (error instanceof ApiError && error.status === 409) {
      this.stale.set(true);
      this.error.set(
        'Другой администратор уже опубликовал формулы. Скопируйте свои правки и загрузите действующую версию.',
      );
    } else if (error instanceof ApiError && error.issues.length) {
      this.error.set('Проверьте формулы и повторите публикацию.');
      const errors: Partial<Formulas> = {};
      for (const { id } of fields) {
        const issue = error.issues.find(({ path }) => path === '/formulas/' + id);
        if (issue) errors[id] = issue.message;
      }
      this.fieldErrors.set(errors);
    } else {
      this.error.set(error instanceof Error ? error.message : 'Не удалось обработать запрос.');
    }
  }
}
