import { DatePipe } from '@angular/common';
import { TuiInput, TuiDataList, TuiCheckbox, TuiNotification, TuiButton } from '@taiga-ui/core';
import { TuiTextarea, TuiSelect, TuiChevron } from '@taiga-ui/kit';
import { ChoiceLabel } from '../shared/choice-label';
import { UnitSelect } from '../shared/unit-select';
import { DecimalInput } from '../shared/decimal-input';
import { EditForm } from '../shared/edit-form';
import { EvidenceEditor } from '../shared/evidence-editor';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AnalysisStore } from '../core/store';
import { emptyProduct } from '../core/model-defaults';
import { Product, ProductInput } from '../core/models';
import { PageHeading, Issues } from '../shared/ui';

@Component({
  selector: 'pf-product-editor',
  imports: [
    DatePipe,
    TuiInput,
    TuiDataList,
    TuiCheckbox,
    TuiNotification,
    TuiButton,
    TuiTextarea,
    TuiSelect,
    TuiChevron,
    ChoiceLabel,
    UnitSelect,
    DecimalInput,
    EditForm,
    EvidenceEditor,
    FormsModule,
    RouterLink,
    PageHeading,
    Issues,
  ],
  templateUrl: './product-editor.html',
})
export class ProductEditorPage {
  readonly planChoices = [
    {
      value: null,
      label: 'Пока нет данных',
    },
    {
      value: true,
      label: 'Да, включено в план',
    },
    {
      value: false,
      label: 'Нет, не включено',
    },
  ] as const;
  readonly waitingChoices = [
    {
      value: null,
      label: 'Нужно уточнить',
    },
    {
      value: true,
      label: 'Да',
    },
    {
      value: false,
      label: 'Нет',
    },
  ] as const;
  readonly store = inject(AnalysisStore);
  private readonly router = inject(Router);
  readonly id = inject(ActivatedRoute).snapshot.paramMap.get('id')!;
  product = this.store.products().find((p) => p.id === this.id);
  readonly isNew = this.id === 'new';
  readonly draft: ProductInput = structuredClone(
    this.product?.data ?? emptyProduct(this.store.version()!.data),
  );
  private etag = this.store.etag();
  readonly loaded = signal(this.isNew);
  confirmDelete = false;
  constructor() {
    if (!this.isNew) void this.load();
  }
  private async load(): Promise<void> {
    try {
      const response = await this.store.api.get<Product>(
        `${this.store.versionPath}/products/${this.id}`,
      );
      this.product = response.data;
      Object.assign(this.draft, response.data.data);
      this.etag = response.etag;
      this.loaded.set(true);
    } catch (error) {
      this.store.report(error);
    }
  }
  async remove(): Promise<void> {
    if (!this.confirmDelete) return;
    await this.store.save(`/products/${this.id}`, null, this.etag, 'DELETE');
    if (!this.store.error()) await this.router.navigateByUrl('/products');
  }
  async save(): Promise<void> {
    const result = await this.store.save<Product>(
      this.isNew ? '/products' : `/products/${this.id}`,
      this.draft,
      this.etag,
      this.isNew ? 'POST' : 'PUT',
    );
    if (result && !this.store.error()) await this.router.navigateByUrl('/products');
  }
}
