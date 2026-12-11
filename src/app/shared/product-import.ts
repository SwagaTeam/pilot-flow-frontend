import { TuiButton, TuiCheckbox, TuiDataList, TuiInput, TuiNotification } from '@taiga-ui/core';
import { TuiTextarea, TuiSelect, TuiChevron } from '@taiga-ui/kit';
import { ChoiceLabel } from './choice-label';
import { TuiTable } from '@taiga-ui/addon-table';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AnalysisStore } from '../core/store';
import { UnsavedChanges } from '../core/unsaved-changes';
import { Product } from '../core/models';
import { ApiError } from '../core/api';
import { EditForm } from './edit-form';
import { DecimalPipe } from './format';
import { ProductPaste, parseExcelProducts } from './excel-products';

@Component({
  selector: 'pf-product-import',
  imports: [
    TuiButton,
    TuiCheckbox,
    TuiDataList,
    TuiInput,
    TuiNotification,
    TuiTextarea,
    TuiSelect,
    TuiChevron,
    ChoiceLabel,
    TuiTable,
    FormsModule,
    EditForm,
    DecimalPipe,
  ],
  templateUrl: './product-import.html',
})
export class ProductImport {
  readonly unitChoices = [
    {
      value: 'piece',
      label: 'Штуки',
    },
    {
      value: 'ton',
      label: 'Тонны',
    },
    {
      value: 'kg',
      label: 'Килограммы',
    },
    {
      value: 'm2',
      label: 'Квадратные метры',
    },
  ] as const;
  readonly store = inject(AnalysisStore);
  private readonly changes = inject(UnsavedChanges);
  readonly open = signal(false);
  readonly preview = signal<ProductPaste | null>(null);
  readonly completed = signal(0);
  readonly uncertain = signal(false);
  reviewed = false;
  text = '';
  header = false;
  unit = 'piece';
  source = this.store.version()?.data.revenueEvidence.source ?? '';

  check(): void {
    this.preview.set(parseExcelProducts(this.text, this.store.version()!.data, this.header));
    this.completed.set(0);
  }

  async close(): Promise<void> {
    if (await this.changes.confirmNavigation()) this.open.set(false);
  }

  async save(): Promise<void> {
    const preview = this.preview();
    if (
      !preview?.rows.length ||
      preview.errors.length ||
      !this.store.writable() ||
      (this.uncertain() && !this.reviewed)
    )
      return;
    const rows = [...preview.rows];
    this.store.saving.set(true);
    this.store.error.set(null);
    this.completed.set(0);
    let etag = this.store.etag();
    let failure: unknown;
    try {
      for (const row of rows) {
        const product = structuredClone(row);
        product.unitCode = this.unit;
        product.financialEvidence.source = this.source.trim() || null;
        const response = await this.store.api.write<Product>(
          'POST',
          this.store.versionPath + '/products',
          product,
          etag ?? undefined,
        );
        this.completed.update((count) => count + 1);
        etag = response.etag;
        if (!etag)
          throw new Error(
            'Продукция добавлена, но сервер не вернул номер изменения. Обновите анализ перед продолжением.',
          );
      }
    } catch (error) {
      failure = error;
      this.uncertain.set(!(error instanceof ApiError) || error.status === 0 || error.status >= 500);
      this.reviewed = false;
    } finally {
      // Never retry confirmed writes. A lost response requires checking the current table first.
      await this.store.open();
      this.store.saving.set(false);
      const remaining = rows.slice(this.completed());
      this.preview.set({ rows: remaining, errors: [] });
      this.text = remaining
        .map((row) =>
          [
            row.name,
            row.revenue,
            row.rawMaterialCost,
            row.salesVolume,
            row.calendarDurationDays,
            row.inProductionPlan === null ? '' : row.inProductionPlan ? 'да' : 'нет',
          ].join('\t'),
        )
        .join('\n');
      this.header = false;
      this.changes.dirty.set(remaining.length > 0);
      this.store.notice.set(
        `Добавлено строк: ${this.completed()}. ${remaining.length ? `Осталось сохранить: ${remaining.length}.` : 'Проверьте сроки изготовления, план и источники в карточках продукции.'}`,
      );
      if (failure) this.store.report(failure);
      if (!remaining.length) this.open.set(false);
    }
  }
}
