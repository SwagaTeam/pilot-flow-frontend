import { TuiTable } from '@taiga-ui/addon-table';
import { TuiRadio, TuiInput, TuiButton, TuiNotification } from '@taiga-ui/core';
import { TuiTextarea } from '@taiga-ui/kit';
import { EditForm } from '../shared/edit-form';
import { EvidenceEditor } from '../shared/evidence-editor';
import { Component, inject } from '@angular/core';
import { rankingSummary } from '../shared/ranking-summary';
import { FormsModule } from '@angular/forms';
import { RouterLink, Router } from '@angular/router';
import { AnalysisStore } from '../core/store';
import { emptyEvidence } from '../core/model-defaults';
import { FamilyEvaluation, SelectionInput } from '../core/models';
import { PageHeading, Issues } from '../shared/ui';
import { DecimalPipe } from '../shared/format';

@Component({
  selector: 'pf-selection',
  imports: [
    TuiTable,
    TuiRadio,
    TuiInput,
    TuiButton,
    TuiNotification,
    TuiTextarea,
    EditForm,
    EvidenceEditor,
    FormsModule,
    RouterLink,
    PageHeading,
    Issues,
    DecimalPipe,
  ],
  templateUrl: './selection.html',
})
export class SelectionPage {
  readonly store = inject(AnalysisStore);
  private readonly router = inject(Router);
  readonly draft: SelectionInput = structuredClone(
    this.store.selection() ?? {
      familyId: '',
      mode: 'ranked',
      dominantProductId: null,
      justification: null,
      directBasisEvidence: emptyEvidence(),
      managerDecisionReference: null,
    },
  );
  summary(): string {
    const selection = this.draft;
    if (selection && selection.mode !== 'ranked') return '';
    return rankingSummary(
      this.store.evaluation()?.families ?? [],
      (id) => this.store.familyName(id),
      selection?.familyId,
    );
  }
  private readonly etag = this.store.etag();
  availability(family: FamilyEvaluation): string {
    if (family.admission === 'excluded') return 'Не выполнены условия участия';
    if (family.admission === 'unknown') return 'Уточните выручку, срок изготовления и план';
    if (!this.store.evaluation()?.canRecommend)
      return 'Сначала заполните показатели и проверьте группы';
    if (family.canSelectRanked)
      return family.rank === 1
        ? 'Первое место — приоритетный выбор'
        : 'Можно выбрать с обоснованием';
    if (family.rank === 2) return 'У второго места должно быть не менее 7 баллов';
    return 'По рейтингу можно выбрать первое или второе место';
  }
  validChoice(): boolean {
    if (this.draft.mode === 'ranked')
      return !!this.store
        .evaluation()
        ?.families.some((f) => f.familyId === this.draft.familyId && f.canSelectRanked);
    return !!this.store
      .directOptions()
      ?.options.some(
        (o) =>
          o.familyId === this.draft.familyId &&
          o.mode === this.draft.mode &&
          o.dominantProductId === this.draft.dominantProductId &&
          o.status === 'eligible',
      );
  }
  requiresReason(): boolean {
    return (
      !!this.draft.familyId &&
      this.draft.mode === 'ranked' &&
      (this.store.evaluation()?.families.find((f) => f.familyId === this.draft.familyId)?.rank !==
        1 ||
        (this.store.evaluation()?.leaderFamilyIds.length ?? 0) > 1)
    );
  }
  selectRanked(familyId: string): void {
    this.draft.familyId = familyId;
    this.draft.mode = 'ranked';
    this.draft.dominantProductId = null;
  }

  async save(): Promise<void> {
    await this.store.save('/selection', this.draft, this.etag);
    if (!this.store.error()) await this.router.navigateByUrl('/protocol');
  }
}
