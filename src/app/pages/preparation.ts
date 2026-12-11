import { TuiInput, TuiButton, TuiCheckbox, TuiDataList } from '@taiga-ui/core';
import { TuiTextarea, TuiSelect, TuiChevron } from '@taiga-ui/kit';
import { TuiTable } from '@taiga-ui/addon-table';
import { ChoiceLabel } from '../shared/choice-label';
import { DecimalInput } from '../shared/decimal-input';
import { EditForm } from '../shared/edit-form';
import { EvidenceEditor } from '../shared/evidence-editor';
import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AnalysisStore } from '../core/store';
import { PageHeading } from '../shared/ui';
import { completeMonthsBefore } from '../shared/period';

@Component({
  selector: 'pf-preparation',
  imports: [
    TuiInput,
    TuiButton,
    TuiCheckbox,
    TuiDataList,
    TuiTextarea,
    TuiSelect,
    TuiChevron,
    TuiTable,
    ChoiceLabel,
    DecimalInput,
    EditForm,
    EvidenceEditor,
    FormsModule,
    PageHeading,
  ],
  templateUrl: './preparation.html',
})
export class PreparationPage {
  readonly participantRoles = [
    {
      value: 'operator',
      label: 'Вводит данные',
    },
    {
      value: 'protocolPreparer',
      label: 'Составляет протокол',
    },
    {
      value: 'decisionMaker',
      label: 'Принимает решение',
    },
    {
      value: 'specialist',
      label: 'Специалист',
    },
  ] as const;
  readonly store = inject(AnalysisStore);
  private readonly router = inject(Router);
  readonly draft = structuredClone(this.store.version()!.data);
  private readonly etag = this.store.etag();
  readonly periods = [
    {
      key: 'financialPeriod',
      label: 'Выручка и затраты: за какие 12 месяцев',
      hint: 'Последние 12 полных месяцев перед началом проекта.',
    },
    {
      key: 'activitiesPeriod',
      label: 'Производственный план: на какой период',
      hint: 'Период, за который проверяем включение изделий в план.',
    },
    {
      key: 'forecastPeriod',
      label: 'Прогноз продаж: на какой период',
      hint: 'Период реализации программы, на который прогнозируется рост.',
    },
    {
      key: 'laborPeriod',
      label: 'Трудоёмкость: за какие 6 месяцев',
      hint: 'Последние 6 полных месяцев перед началом проекта.',
    },
  ] as const;
  fillPeriods(): void {
    const financial = completeMonthsBefore(this.draft.projectStartDate, 12);
    const labor = completeMonthsBefore(this.draft.projectStartDate, 6);
    if (!financial || !labor) return;
    this.draft.financialPeriod = financial;
    this.draft.laborPeriod = labor;
    this.draft.revenueEvidence.period = { ...financial };
  }
  setDate(key: (typeof this.periods)[number]['key'], side: 'start' | 'end', value: string): void {
    const current = this.draft[key] ?? { start: '', end: '' };
    current[side] = value;
    this.draft[key] = !current.start && !current.end ? null : current;
    if (key === 'financialPeriod') this.draft.revenueEvidence.period = this.draft[key];
  }
  async next(): Promise<void> {
    await this.store.save('', this.draft, this.etag);
    if (!this.store.error()) await this.router.navigateByUrl('/products');
  }
}
