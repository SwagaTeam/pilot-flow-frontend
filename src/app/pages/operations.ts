import { TuiInput, TuiDataList, TuiButton, TuiCheckbox } from '@taiga-ui/core';
import { TuiSelect, TuiChevron } from '@taiga-ui/kit';
import { ChoiceLabel } from '../shared/choice-label';
import { TuiTable } from '@taiga-ui/addon-table';
import { DecimalInput } from '../shared/decimal-input';
import { EditForm } from '../shared/edit-form';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AnalysisStore } from '../core/store';
import { emptyEvidence } from '../core/model-defaults';
import { Operation, OperationInput } from '../core/models';
import { EvidenceEditor } from '../shared/evidence-editor';
import { PageHeading } from '../shared/ui';

@Component({
  selector: 'pf-operations',
  imports: [
    TuiInput,
    TuiDataList,
    TuiButton,
    TuiCheckbox,
    TuiSelect,
    TuiChevron,
    ChoiceLabel,
    TuiTable,
    DecimalInput,
    EditForm,
    FormsModule,
    RouterLink,
    EvidenceEditor,
    PageHeading,
  ],
  templateUrl: './operations.html',
})
export class OperationsPage {
  readonly operationKinds = [
    {
      value: 'operation',
      label: 'Операция',
    },
    {
      value: 'equipment',
      label: 'Оборудование',
    },
    {
      value: 'workplace',
      label: 'Рабочее место',
    },
    {
      value: 'section',
      label: 'Участок',
    },
  ] as const;
  readonly store = inject(AnalysisStore);
  private readonly router = inject(Router);
  readonly id = inject(ActivatedRoute).snapshot.paramMap.get('id');
  readonly draft = signal<OperationInput | null>(null);
  private etag = this.store.etag();
  confirmDelete = false;
  readonly kinds: Record<OperationInput['kind'], string> = {
    operation: 'Операция',
    equipment: 'Оборудование',
    workplace: 'Рабочее место',
    section: 'Участок',
  };
  constructor() {
    if (this.id === 'new')
      this.draft.set({
        name: '',
        kind: 'operation',
        workplaceName: null,
        aggregationCoveragePercent: null,
        aggregationEvidence: emptyEvidence(),
      });
    else if (this.id) void this.load();
  }
  private async load(): Promise<void> {
    try {
      const result = await this.store.api.get<Operation>(
        `${this.store.versionPath}/operations/${this.id}`,
      );
      this.draft.set(result.data.data);
      this.etag = result.etag;
    } catch (error) {
      this.store.report(error);
    }
  }
  async save(): Promise<void> {
    const result = await this.store.save(
      this.id === 'new' ? '/operations' : `/operations/${this.id}`,
      this.draft(),
      this.etag,
      this.id === 'new' ? 'POST' : 'PUT',
    );
    if (result && !this.store.error()) await this.router.navigateByUrl('/operations');
  }
  async remove(): Promise<void> {
    if (!this.confirmDelete) return;
    await this.store.save(`/operations/${this.id}`, null, this.etag, 'DELETE');
    if (!this.store.error()) await this.router.navigateByUrl('/operations');
  }
}
