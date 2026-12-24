import { Injectable, computed, inject, signal } from '@angular/core';
import { ApiError, PilotApi } from './api';
import { AnalysisData, AnalysisReader } from './analysis-reader';
import { UnsavedChanges } from './unsaved-changes';
import {
  Version,
  Product,
  Operation,
  Family,
  Evaluation,
  FamilyMatrix,
  SelectionInput,
  ProtocolInput,
  Validation,
  Identity,
  DirectSelectionOptions,
} from './models';

@Injectable({ providedIn: 'root' })
export class AnalysisStore {
  readonly api = inject(PilotApi);
  private readonly reader = inject(AnalysisReader);
  private readonly changes = inject(UnsavedChanges);
  readonly version = signal<Version | null>(null);
  readonly products = signal<Product[]>([]);
  readonly operations = signal<Operation[]>([]);
  readonly families = signal<Family[]>([]);
  readonly evaluation = signal<Evaluation | null>(null);
  readonly rankedFamilies = computed(() =>
    [...(this.evaluation()?.families ?? [])].sort(
      (first, second) =>
        Number(first.admission === 'excluded') - Number(second.admission === 'excluded') ||
        (first.rank ?? Number.MAX_SAFE_INTEGER) - (second.rank ?? Number.MAX_SAFE_INTEGER),
    ),
  );
  readonly matrix = signal<FamilyMatrix | null>(null);
  readonly selection = signal<SelectionInput | null>(null);
  readonly protocol = signal<ProtocolInput | null>(null);
  readonly validation = signal<Validation | null>(null);
  readonly directOptions = signal<DirectSelectionOptions | null>(null);
  readonly identity = signal<Identity | null>(null);
  readonly busy = signal(false);
  readonly saving = signal(false);
  readonly error = signal<ApiError | null>(null);
  readonly notice = signal('');
  readonly etag = signal<string | null>(null);
  readonly writable = computed(
    () =>
      this.identity()?.workspaceRole !== 'viewer' &&
      this.api.session.authenticated() &&
      this.version()?.state === 'draft' &&
      !!this.etag() &&
      !this.saving() &&
      !this.busy(),
  );
  private analysisId = '';
  private versionId = '';
  private loadRequestId = 0;

  get versionPath(): string {
    if (this.analysisId.length === 0 || this.versionId.length === 0) {
      throw new ApiError('Сначала выберите анализ и его версию.');
    }
    return `/analyses/${this.analysisId}/versions/${this.versionId}`;
  }

  familyName(id: string | null | undefined): string {
    return this.families().find((f) => f.id === id)?.data.name ?? 'Группа не назначена';
  }
  operationName(id: string): string {
    return this.operations().find((o) => o.id === id)?.data.name ?? 'Операция';
  }
  productName(id: string): string {
    return this.products().find((p) => p.id === id)?.data.name ?? 'Продукция';
  }
  familyOf(productId: string): Family | undefined {
    return this.families().find((f) => f.productIds.includes(productId));
  }
  report(error: unknown): void {
    this.error.set(
      error instanceof ApiError
        ? error
        : new ApiError(error instanceof Error ? error.message : 'Не удалось загрузить данные.'),
    );
  }

  async open(analysisId = this.analysisId, versionId = this.versionId): Promise<void> {
    if (!analysisId || !versionId) return;
    const requestId = ++this.loadRequestId;
    this.analysisId = analysisId;
    this.versionId = versionId;
    this.busy.set(true);
    this.error.set(null);
    this.etag.set(null);
    if (this.version()?.id !== versionId) {
      this.version.set(null);
      this.notice.set('');
    }
    try {
      const analysis = await this.reader.load(this.versionPath);
      // A slow previous request must not replace the analysis opened more recently.
      if (requestId === this.loadRequestId) {
        this.applyAnalysis(analysis);
        sessionStorage.setItem('pilot-flow.analysis', JSON.stringify({ analysisId, versionId }));
      }
    } catch (error) {
      if (requestId === this.loadRequestId) {
        this.report(error);
      }
    } finally {
      if (requestId === this.loadRequestId) {
        this.busy.set(false);
      }
    }
  }

  async restore(): Promise<void> {
    if (!this.api.session.authenticated()) return;
    try {
      const saved = JSON.parse(sessionStorage.getItem('pilot-flow.analysis') ?? 'null');
      if (saved?.analysisId && saved?.versionId) await this.open(saved.analysisId, saved.versionId);
    } catch {
      sessionStorage.removeItem('pilot-flow.analysis');
    }
  }
  clear(): void {
    ++this.loadRequestId;
    this.busy.set(false);
    this.version.set(null);
    this.etag.set(null);
    this.identity.set(null);
    this.products.set([]);
    this.families.set([]);
    this.operations.set([]);
    this.selection.set(null);
    this.protocol.set(null);
    this.evaluation.set(null);
    this.matrix.set(null);
    this.validation.set(null);
    this.directOptions.set(null);
    this.error.set(null);
    this.notice.set('');
    this.analysisId = '';
    this.versionId = '';
  }
  async save<T>(
    suffix: string,
    data: unknown,
    etag: string | null,
    method: 'POST' | 'PUT' | 'DELETE' = 'PUT',
  ): Promise<T | undefined> {
    if (this.saving()) return undefined;
    this.saving.set(true);
    this.error.set(null);
    this.notice.set('');
    try {
      const result = await this.api.write<T>(
        method,
        this.versionPath + suffix,
        data,
        etag ?? undefined,
      );
      this.changes.dirty.set(false);
      await this.open();
      this.notice.set(
        this.error()
          ? 'Изменения сохранены, но обновить данные не удалось.'
          : 'Изменения сохранены',
      );
      return result.data;
    } catch (error) {
      this.report(error);
      return undefined;
    } finally {
      this.saving.set(false);
    }
  }

  private applyAnalysis(analysis: AnalysisData): void {
    this.version.set(analysis.version);
    this.etag.set(analysis.etag);
    this.products.set(analysis.products);
    this.operations.set(analysis.operations);
    this.families.set(analysis.families);
    this.evaluation.set(analysis.evaluation);
    this.matrix.set(analysis.matrix);
    this.selection.set(analysis.selection);
    this.protocol.set(analysis.protocol);
    this.validation.set(analysis.validation);
    this.identity.set(analysis.identity);
    this.directOptions.set(analysis.directOptions);
  }
}
