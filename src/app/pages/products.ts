import { TuiInput, TuiDataList, TuiButton } from '@taiga-ui/core';
import { TuiSelect, TuiChevron, TuiBadge } from '@taiga-ui/kit';
import { ChoiceLabel } from '../shared/choice-label';
import { TuiTable } from '@taiga-ui/addon-table';
import { ProductImport } from '../shared/product-import';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AnalysisStore } from '../core/store';
import { DecimalPipe } from '../shared/format';
import { PageHeading } from '../shared/ui';

@Component({
  selector: 'pf-products',
  imports: [
    TuiInput,
    TuiDataList,
    TuiButton,
    TuiSelect,
    TuiChevron,
    TuiBadge,
    ChoiceLabel,
    TuiTable,
    ProductImport,
    FormsModule,
    RouterLink,
    DecimalPipe,
    PageHeading,
  ],
  templateUrl: './products.html',
})
export class ProductsPage {
  readonly productFilters = [
    {
      value: 'all',
      label: 'Вся продукция',
    },
    {
      value: 'complete',
      label: 'Данные заполнены',
    },
    {
      value: 'incomplete',
      label: 'Есть незаполненные данные',
    },
  ] as const;
  readonly pageSizes = [
    {
      value: 25,
      label: '25',
    },
    {
      value: 50,
      label: '50',
    },
    {
      value: 100,
      label: '100',
    },
  ] as const;
  readonly store = inject(AnalysisStore);
  readonly query = signal('');
  readonly filter = signal('all');
  readonly page = signal(0);
  readonly pageSize = signal(25);
  readonly filtered = computed(() => {
    const query = this.query().trim().toLocaleLowerCase('ru');
    const completeness = this.filter();

    return this.store.products().filter((product) => {
      const nameAndCode = `${product.data.name} ${product.data.productCode ?? ''}`;
      const matchesQuery = nameAndCode.toLocaleLowerCase('ru').includes(query);
      const matchesCompleteness = completeness === 'all' || completeness === product.completeness;
      return matchesQuery && matchesCompleteness;
    });
  });
  readonly visible = computed(() =>
    this.filtered().slice(this.page() * this.pageSize(), (this.page() + 1) * this.pageSize()),
  );
  row(id: string) {
    return this.store.matrix()?.products.find((p) => p.productId === id);
  }
}
