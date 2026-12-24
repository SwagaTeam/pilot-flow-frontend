import { scoreRows, scoreExpression, ScoreRow } from '../shared/score-table';
import {
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  signal,
  viewChildren,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TuiButton, TuiCheckbox, TuiNotification } from '@taiga-ui/core';
import { TuiButtonLoading, TuiTextarea } from '@taiga-ui/kit';
import { ApiError, PilotApi } from '../core/api';
import { AuthSession } from '../core/session';
import { UnsavedChanges } from '../core/unsaved-changes';
import type { ScoringFormulas, ScoringRuleVersion } from '../core/models';
import { scoringFields } from '../shared/scoring-fields';
import { PageHeading } from '../shared/ui';

const path = '/admin/scoring-rules';

type Criterion = keyof ScoringFormulas;

@Component({
  selector: 'pf-scoring-admin',
  imports: [
    FormsModule,
    PageHeading,
    TuiButton,
    TuiButtonLoading,
    TuiCheckbox,
    TuiNotification,
    TuiTextarea,
  ],
  templateUrl: './scoring-admin.html',
  styleUrl: './scoring-admin.scss',
})
export class ScoringAdminPage {
  private readonly api = inject(PilotApi);
  readonly canEdit = inject(AuthSession).canEditScoring;
  private readonly destroyRef = inject(DestroyRef);
  private readonly injector = inject(Injector);
  private readonly changes = inject(UnsavedChanges);
  private readonly editors = viewChildren<ElementRef<HTMLTextAreaElement>>('editor');
  readonly fields = scoringFields;
  readonly current = signal<ScoringRuleVersion | null>(null);
  readonly formulas = signal<ScoringFormulas | null>(null);
  readonly loading = signal(false);
  readonly publishing = signal(false);
  readonly error = signal('');
  readonly feedback = signal('');
  readonly fieldErrors = signal<Partial<ScoringFormulas>>({});
  readonly stale = signal(false);
  readonly modified = computed(() => {
    const current = this.current();
    const draft = this.formulas();
    return this.fields.filter(({ id }) => draft?.[id] !== current?.formulas[id]);
  });
  readonly canPublish = computed(
    () =>
      this.canEdit() &&
      this.modified().length > 0 &&
      !this.loading() &&
      !this.publishing() &&
      !this.stale() &&
      this.fields.every(({ id }) => !this.fieldErrors()[id]),
  );
  confirmed = false;
  readonly scoreRows = scoreRows;
  readonly terms: Record<string, string> = {
    value: 'Значение',
    rank: 'Место',
    type: 'Код типа',
    best: 'Максимум',
  };
  readonly weights = computed(() => {
    const parts = this.formulas()?.total.split('+') ?? [];
    const criteria = this.fields.filter((field) => field.id !== 'total');
    if (parts.length !== criteria.length) return [];
    return criteria
      .map((field, i) => {
        const [id, weight = '1', ...extra] = parts[i].split('*').map((value) => value.trim());
        return {
          ...field,
          weight,
          valid: id === field.id && extra.length === 0 && /^\d+(?:\.\d+)?$/.test(weight),
        };
      })
      .filter((row, _, all) => all.every((item) => item.valid));
  });

  changeWeight(index: number, input: HTMLInputElement): void {
    const rows = this.weights();
    const weight = input.value.trim().replace(',', '.');
    if (/^\d+(?:\.\d+)?$/.test(weight) == false) {
      input.value = rows[index].weight;
      this.error.set('Укажите неотрицательный вес критерия.');
      return;
    }
    this.edit(
      'total',
      rows
        .map((row, i) => {
          const value = i === index ? weight : row.weight;
          return value === '1' ? row.id : row.id + ' * ' + value;
        })
        .join(' + '),
    );
  }

  readonly advanced = signal(false);

  updateCell(
    id: Criterion,
    index: number,
    key: 'limit' | 'points' | 'op',
    input: HTMLInputElement | HTMLSelectElement,
  ): void {
    const rows: ScoreRow[] = scoreRows(this.formulas()?.[id] ?? '');
    const row = rows[index];
    if (row === undefined) return;
    const value = input.value.trim().replace(',', '.');
    if (
      key !== 'op' &&
      /^\d+(?:\.\d+)?$/.test(value) === false &&
      (key !== 'points' || value !== 'empty')
    ) {
      input.value = row[key];
      this.error.set('Введите неотрицательное число. Изменение ячейки отменено.');
      return;
    }
    row[key] = value;
    this.edit(id, scoreExpression(rows));
  }

  constructor() {
    void this.load();
  }

  async load(): Promise<void> {
    if (this.loading() || this.publishing()) return;
    this.loading.set(true);
    this.error.set('');
    this.feedback.set('');
    try {
      const { data } = await this.api.get<ScoringRuleVersion>(path);
      if (this.destroyRef.destroyed) return;
      // Keep local edits visible alongside newer values after a version conflict.
      const draft = this.formulas();
      const modified = this.modified();
      this.setCurrent(data);
      if (draft) {
        for (const { id } of modified) this.edit(id, draft[id]);
        this.feedback.set(
          'Действующие формулы обновлены. Сравните их со своими правками перед публикацией.',
        );
      }
    } catch (error) {
      this.report(error);
    } finally {
      this.loading.set(false);
    }
  }

  edit(criterion: Criterion, value: string | null): void {
    const draft = this.formulas();
    if (!draft) return;
    const expression = value ?? '';
    this.formulas.set({ ...draft, [criterion]: expression });
    this.changes.dirty.set(this.modified().length > 0);
    this.fieldErrors.update((errors) => ({
      ...errors,
      [criterion]: !expression.trim()
        ? 'Введите формулу или верните действующую.'
        : expression.length > 300
          ? 'Сократите формулу до 300 символов.'
          : undefined,
    }));
    if (!this.stale()) this.error.set('');
    this.feedback.set('');
    this.confirmed = false;
  }

  focusFormula(id: Criterion): void {
    this.advanced.set(true);
    const editor = this.editors().find(({ nativeElement }) => nativeElement.id === id + '-formula');
    afterNextRender(() => editor?.nativeElement.focus(), { injector: this.injector });
  }

  insertVariable(editor: HTMLTextAreaElement, name: Criterion): void {
    const { selectionStart, selectionEnd, value, maxLength } = editor;
    if (value.length - (selectionEnd - selectionStart) + name.length > maxLength) {
      this.error.set('Для вставки критерия сократите итоговую формулу до 300 символов.');
      editor.focus();
      return;
    }
    editor.setRangeText(name, selectionStart, selectionEnd, 'end');
    editor.dispatchEvent(new Event('input', { bubbles: true }));
    editor.focus();
  }

  async publish(): Promise<void> {
    const current = this.current();
    const formulas = this.formulas();
    if (!current || !formulas || !this.canPublish() || !this.confirmed) return;
    this.error.set('');
    this.feedback.set('');
    this.publishing.set(true);
    try {
      const { data } = await this.api.write<ScoringRuleVersion>('PUT', path, {
        version: current.version,
        formulas,
      });
      this.setCurrent(data);
      this.feedback.set(
        'Формулы опубликованы. Новые анализы и новые версии будут использовать эти правила.',
      );
    } catch (error) {
      this.confirmed = false;
      this.report(error);
    } finally {
      this.publishing.set(false);
    }
  }

  private setCurrent(data: ScoringRuleVersion): void {
    this.current.set(data);
    this.formulas.set({ ...data.formulas });
    this.changes.dirty.set(false);
    this.stale.set(false);
    this.fieldErrors.set({});
    this.confirmed = false;
  }

  private report(error: unknown): void {
    if (error instanceof ApiError && error.status === 403) {
      this.error.set('У этой учётной записи нет доступа к настройке формул.');
    } else if (error instanceof ApiError && error.status === 409) {
      this.stale.set(true);
      this.error.set(
        'Другой администратор уже опубликовал формулы. Загрузите действующую версию для сравнения. Ваши правки останутся в полях.',
      );
    } else if (error instanceof ApiError && error.issues.length) {
      this.error.set('Проверьте формулы и повторите публикацию.');
      const errors: Partial<ScoringFormulas> = {};
      for (const { id } of this.fields) {
        const issue = error.issues.find(({ path }) => path === '/formulas/' + id);
        if (issue) errors[id] = issue.message;
      }
      this.fieldErrors.set(errors);
      const firstInvalid = this.fields.find(({ id }) => errors[id]);
      if (firstInvalid) {
        afterNextRender(() => this.focusFormula(firstInvalid.id), { injector: this.injector });
      }
    } else {
      this.error.set(error instanceof Error ? error.message : 'Не удалось обработать запрос.');
    }
  }
}
