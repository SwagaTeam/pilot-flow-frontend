import { EvidenceEditor } from '../shared/evidence-editor';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AnalysisStore } from '../core/store';
import { emptyEvidence } from '../core/model-defaults';
import { Product, ProductInput } from '../core/models';
import { PageHeading, Issues } from '../shared/ui';

@Component({
  selector: 'pf-product-editor',
  imports: [EvidenceEditor, FormsModule, RouterLink, PageHeading, Issues],
  templateUrl: './product-editor.html',
})
export class ProductEditorPage {
  readonly store = inject(AnalysisStore);
  private readonly router = inject(Router);
  readonly id = inject(ActivatedRoute).snapshot.paramMap.get('id')!;
  product = this.store.products().find((p) => p.id === this.id);
  readonly isNew = this.id === 'new';
  readonly draft: ProductInput = structuredClone(
    this.product?.data ?? {
      name: '',
      unitCode: 'piece',
      salesVolume: null,
      revenue: null,
      rawMaterialCost: null,
      financialEvidence: {
        ...emptyEvidence(),
        period: this.store.version()?.data.financialPeriod ?? null,
      },
      calendarDurationDays: null,
      durationStart: null,
      durationEnd: null,
      includesWaiting: null,
      durationEvidence: emptyEvidence(),
      inProductionPlan: null,
      planEvidence: {
        ...emptyEvidence(),
        period: this.store.version()?.data.activitiesPeriod ?? null,
      },
      isOther: false,
      productCode: null,
    },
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
