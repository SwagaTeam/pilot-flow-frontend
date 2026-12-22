import { TuiInput, TuiNotification, TuiCheckbox, TuiButton } from '@taiga-ui/core';
import { TuiTable } from '@taiga-ui/addon-table';
import { TuiTextarea, TuiBadge } from '@taiga-ui/kit';
import { EditForm } from '../shared/edit-form';
import { RouteEditor } from '../shared/route-editor';
import { Issues } from '../shared/ui';
import { EvidenceEditor } from '../shared/evidence-editor';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink, Router } from '@angular/router';
import { AnalysisStore } from '../core/store';
import { emptyEvidence } from '../core/model-defaults';
import { Family, FamilyInput, FamilySuggestions } from '../core/models';
import { PageHeading } from '../shared/ui';
import { DecimalPipe } from '../shared/format';

@Component({
  selector: 'pf-families',
  imports: [
    TuiInput,
    TuiNotification,
    TuiCheckbox,
    TuiButton,
    TuiTable,
    TuiTextarea,
    TuiBadge,
    EditForm,
    RouteEditor,
    Issues,
    EvidenceEditor,
    FormsModule,
    RouterLink,
    PageHeading,
    DecimalPipe,
  ],
  templateUrl: './families.html',
})
export class FamiliesPage {
  readonly store = inject(AnalysisStore);
  readonly productsById = computed(
    () => new Map(this.store.products().map((product) => [product.id, product.data])),
  );
  readonly candidates = computed(() =>
    this.store.products().filter((product) => !product.data.isOther),
  );
  readonly unassigned = computed(
    () => this.candidates().filter((product) => !this.store.familyOf(product.id)).length,
  );

  private readonly router = inject(Router);
  private readonly activated = inject(ActivatedRoute);
  readonly id = this.activated.snapshot.paramMap.get('id');
  readonly sourceProductId = this.activated.snapshot.queryParamMap.get('product');
  family = this.store.families().find((f) => f.id === this.id);
  readonly draft: FamilyInput = structuredClone(
    this.family?.data ?? {
      name: '',
      startBoundary: null,
      endBoundary: null,
      compositionReason: null,
      confirmed: false,
      confirmationEvidence: emptyEvidence(),
      route: { steps: [] },
    },
  );
  private etag = this.store.etag();
  constructor() {
    if (!this.id) void this.loadSuggestions();
    else if (this.id !== 'new') void this.loadFamily();
    if (this.id === 'new' && this.sourceProductId) void this.loadRoute();
  }
  readonly suggestions = signal<FamilySuggestions | null>(null);
  readonly loaded = signal(!this.id || this.id === 'new');
  confirmDelete = false;
  private async loadFamily(): Promise<void> {
    try {
      const response = await this.store.api.get<Family>(
        `${this.store.versionPath}/families/${this.id}`,
      );
      this.family = response.data;
      Object.assign(this.draft, response.data.data);
      this.etag = response.etag;
      this.loaded.set(true);
    } catch (error) {
      this.store.report(error);
    }
  }
  private async loadSuggestions(): Promise<void> {
    try {
      this.suggestions.set(
        (
          await this.store.api.get<FamilySuggestions>(
            `${this.store.versionPath}/family-suggestions`,
          )
        ).data,
      );
    } catch (error) {
      this.store.report(error);
    }
  }
  async remove(): Promise<void> {
    if (!this.confirmDelete) return;
    await this.store.save(`/families/${this.id}`, null, this.etag, 'DELETE');
    if (!this.store.error()) await this.router.navigateByUrl('/families');
  }
  private async loadRoute(): Promise<void> {
    this.loaded.set(false);
    try {
      const response = await this.store.api.get<FamilyInput['route']>(
        `${this.store.versionPath}/products/${this.sourceProductId}/route`,
      );
      this.draft.route = {
        steps: response.data.steps.map((step) => ({ ...step, occurrenceId: crypto.randomUUID() })),
      };
      this.etag = response.etag;
      this.loaded.set(true);
    } catch (error) {
      this.store.report(error);
    }
  }
  evaluation(id: string) {
    return this.store.evaluation()?.families.find((f) => f.familyId === id);
  }
  cycle(id: string) {
    return this.store.matrix()?.cycles.find((f) => f.familyId === id);
  }
  routeNames(family: Family): string {
    return family.data.route.steps.map((s) => this.store.operationName(s.operationId)).join(' → ');
  }
  async save(): Promise<void> {
    const result = await this.store.save<Family>(
      this.id === 'new' ? '/families' : `/families/${this.id}`,
      this.draft,
      this.etag,
      this.id === 'new' ? 'POST' : 'PUT',
    );
    if (!result || this.store.error()) return;
    if (this.id === 'new' && this.sourceProductId) {
      await this.store.save(
        '/assignments',
        {
          assignments: [{ productId: this.sourceProductId, familyId: result.id }],
          reason: this.draft.compositionReason || 'Создана отдельная группа',
        },
        this.store.etag(),
      );
      if (this.store.error()) {
        this.store.notice.set(
          'Группа создана. Вернитесь к списку групп и добавьте изделие в неё вручную.',
        );
        return;
      }
    }
    await this.router.navigateByUrl('/families');
  }
}
