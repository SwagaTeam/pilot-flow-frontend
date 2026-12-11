import { TuiCheckbox, TuiInput, TuiDataList, TuiNotification, TuiButton } from '@taiga-ui/core';
import { TuiTextarea, TuiSelect, TuiChevron } from '@taiga-ui/kit';
import { ChoiceLabel } from '../shared/choice-label';
import { DecimalInput } from '../shared/decimal-input';
import { EditForm } from '../shared/edit-form';
import { EvidenceEditor } from '../shared/evidence-editor';
import { UnitSelect } from '../shared/unit-select';
import { DecimalPipe } from '../shared/format';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AnalysisStore } from '../core/store';
import { Evidence, MetricsInput } from '../core/models';
import { PageHeading } from '../shared/ui';

type EditableCriterion = 'salesGrowth' | 'load' | 'productionType' | 'labor';
const evidenceKeys = {
  salesGrowth: 'salesGrowthEvidence',
  load: 'loadEvidence',
  productionType: 'productionTypeEvidence',
  labor: 'laborEvidence',
} as const;

@Component({
  selector: 'pf-metrics',
  imports: [
    TuiCheckbox,
    TuiInput,
    TuiDataList,
    TuiNotification,
    TuiButton,
    TuiTextarea,
    TuiSelect,
    TuiChevron,
    ChoiceLabel,
    DecimalInput,
    EditForm,
    EvidenceEditor,
    UnitSelect,
    DecimalPipe,
    FormsModule,
    RouterLink,
    PageHeading,
  ],
  templateUrl: './metrics.html',
})
export class MetricsPage {
  readonly loadModes = [
    {
      value: 'manual',
      label: 'Процент уже известен',
    },
    {
      value: 'calculated',
      label: 'Посчитать из факта и мощности',
    },
  ] as const;
  readonly productionTypes = [
    {
      value: null,
      label: 'Выберите тип',
    },
    {
      value: 'largeSeries',
      label: 'Крупносерийное — большие повторяющиеся партии',
    },
    {
      value: 'mediumSeries',
      label: 'Среднесерийное — повторяющиеся партии',
    },
    {
      value: 'smallSeries',
      label: 'Мелкосерийное — небольшие партии',
    },
    {
      value: 'project',
      label: 'Проектное — отдельные заказы',
    },
  ] as const;
  readonly laborModes = [
    {
      value: 'manual',
      label: 'Часы на единицу уже известны',
    },
    {
      value: 'calculated',
      label: 'Посчитать из часов и выпуска',
    },
  ] as const;
  readonly store = inject(AnalysisStore);
  private readonly router = inject(Router);
  readonly id = inject(ActivatedRoute).snapshot.paramMap.get('id')!;
  readonly draft = signal<MetricsInput | null>(null);
  readonly loading = signal(true);
  readonly omitted = signal<Record<EditableCriterion, boolean>>({
    salesGrowth: false,
    load: false,
    productionType: false,
    labor: false,
  });
  readonly loadMode = signal<'manual' | 'calculated'>('manual');
  private etag: string | null = null;

  constructor() {
    void this.load();
  }

  result() {
    return this.store.evaluation()?.families.find((family) => family.familyId === this.id);
  }
  evidence(criterion: EditableCriterion): Evidence {
    return this.draft()![evidenceKeys[criterion]];
  }

  setOmitted(criterion: EditableCriterion, omitted: boolean): void {
    this.omitted.update((current) => ({ ...current, [criterion]: omitted }));
    const draft = this.draft()!;
    if (!omitted) {
      this.evidence(criterion).missingReason = null;
      return;
    }
    if (criterion === 'salesGrowth') draft.salesGrowthPercent = null;
    if (criterion === 'productionType') draft.productionType = null;
    if (criterion === 'load') {
      draft.loadPercent = null;
      draft.loadActual = null;
      draft.loadCapacity = null;
    }
    if (criterion === 'labor') {
      draft.laborHoursPerUnit = null;
      draft.directLaborHours = null;
      draft.outputQuantity = null;
    }
  }

  async load(): Promise<void> {
    try {
      const response = await this.store.api.get<MetricsInput>(
        `${this.store.versionPath}/families/${this.id}/metrics`,
      );
      const metrics = response.data;
      this.draft.set(metrics);
      const isMissing = {
        salesGrowth: metrics.salesGrowthPercent === null,
        productionType: metrics.productionType === null,
        load: metrics.loadPercent === null && metrics.loadActual === null,
        labor: metrics.laborHoursPerUnit === null && metrics.directLaborHours === null,
      };
      for (const criterion of Object.keys(evidenceKeys) as EditableCriterion[]) {
        this.omitted.update((current) => ({
          ...current,
          [criterion]: isMissing[criterion] && !!this.evidence(criterion).missingReason?.trim(),
        }));
      }
      metrics.salesGrowthEvidence.period ??= structuredClone(
        this.store.version()?.data.forecastPeriod ?? null,
      );
      metrics.laborEvidence.period ??= structuredClone(
        this.store.version()?.data.laborPeriod ?? null,
      );
      this.loadMode.set(metrics.loadActual !== null ? 'calculated' : 'manual');
      this.etag = response.etag;
    } catch (error) {
      this.store.report(error);
    } finally {
      this.loading.set(false);
    }
  }

  async save(): Promise<void> {
    const draft = structuredClone(this.draft()!);
    if (this.loadMode() === 'manual') {
      draft.loadActual = null;
      draft.loadCapacity = null;
      draft.loadUnit = null;
    } else draft.loadPercent = null;
    if (draft.laborMode === 'manual') {
      draft.directLaborHours = null;
      draft.outputQuantity = null;
    } else {
      draft.laborHoursPerUnit = null;
      draft.laborBaseQuantity = null;
    }
    await this.store.save(`/families/${this.id}/metrics`, draft, this.etag);
    if (!this.store.error()) await this.router.navigateByUrl('/comparison');
  }
}
