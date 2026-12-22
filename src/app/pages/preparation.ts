import { TuiInput, TuiButton, TuiCheckbox, TuiDataList } from '@taiga-ui/core';
import { TuiTextarea, TuiSelect, TuiChevron } from '@taiga-ui/kit';
import { ChoiceLabel } from '../shared/choice-label';
import { DecimalInput } from '../shared/decimal-input';
import { EditForm } from '../shared/edit-form';
import { EvidenceEditor } from '../shared/evidence-editor';
import {
  afterNextRender,
  Component,
  ElementRef,
  inject,
  Injector,
  viewChild,
  viewChildren,
} from '@angular/core';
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
    ChoiceLabel,
    DecimalInput,
    EditForm,
    EvidenceEditor,
    FormsModule,
    PageHeading,
  ],
  templateUrl: './preparation.html',
  styleUrl: './preparation.scss',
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
      label: 'Выручка и затраты',
      hint: 'Последние 12 полных месяцев перед началом проекта.',
    },
    {
      key: 'laborPeriod',
      label: 'Трудоёмкость',
      hint: 'Последние 6 полных месяцев перед началом проекта.',
    },
    {
      key: 'activitiesPeriod',
      label: 'Производственный план',
      hint: 'Период, за который проверяем включение изделий в план.',
    },
    {
      key: 'forecastPeriod',
      label: 'Прогноз продаж',
      hint: 'Период реализации программы, на который прогнозируется рост.',
    },
  ] as const;
  private readonly injector = inject(Injector);
  private readonly participantNames = viewChildren<ElementRef<HTMLInputElement>>('personName');
  private readonly addButton = viewChild<ElementRef<HTMLButtonElement>>('addPerson');

  periodsFilled = false;

  addParticipant(): void {
    this.draft.participants.push({ fullName: null, position: null, role: 'specialist' });
    this.focusParticipant(this.draft.participants.length - 1);
  }

  removeParticipant(index: number): void {
    this.draft.participants.splice(index, 1);
    this.focusParticipant(Math.min(index, this.draft.participants.length - 1));
  }

  private focusParticipant(index: number): void {
    afterNextRender(
      () => {
        const field = this.participantNames()[index] ?? this.addButton();
        field?.nativeElement.focus();
      },
      { injector: this.injector },
    );
  }

  fillPeriods(): void {
    const financial = completeMonthsBefore(this.draft.projectStartDate, 12);
    const labor = completeMonthsBefore(this.draft.projectStartDate, 6);
    if (!financial || !labor) return;
    this.periodsFilled = true;
    this.draft.financialPeriod = financial;
    this.draft.laborPeriod = labor;
    this.draft.revenueEvidence.period = { ...financial };
  }
  setDate(key: (typeof this.periods)[number]['key'], side: 'start' | 'end', value: string): void {
    if (key === 'financialPeriod' || key === 'laborPeriod') this.periodsFilled = false;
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
