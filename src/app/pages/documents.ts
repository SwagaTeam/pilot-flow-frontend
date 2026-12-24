import { TuiNotification, TuiButton, TuiCheckbox, TuiInput } from '@taiga-ui/core';
import { TuiBadge } from '@taiga-ui/kit';
import { ApiError } from '../core/api';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DatePipe } from '@angular/common';
import { RouterLink, Router } from '@angular/router';
import { AnalysisStore } from '../core/store';
import { Decision, Version, ProtocolPreview } from '../core/models';
import { PageHeading, Issues } from '../shared/ui';

@Component({
  selector: 'pf-documents',
  imports: [
    TuiNotification,
    TuiButton,
    TuiCheckbox,
    TuiInput,
    TuiBadge,
    FormsModule,
    RouterLink,
    DatePipe,
    PageHeading,
    Issues,
  ],
  templateUrl: './documents.html',
})
export class DocumentsPage {
  readonly store = inject(AnalysisStore);
  private readonly router = inject(Router);
  readonly decisions = signal<Decision[]>([]);
  readonly preview = signal<ProtocolPreview | null>(null);
  readonly selected = signal<Decision | null>(null);
  readonly downloading = signal(false);
  confirm = false;
  forkReason = '';
  private etag = this.store.etag();
  readonly files = [
    {
      key: 'protocol',
      title: 'Протокол выбора пилотного потока',
      description: 'Выбранный поток, основания решения и подписи',
      path: '/protocol',
    },
    {
      key: 'familyMatrix',
      title: 'Матрица семейств',
      description: 'Изделия, их группы, выручка и время изготовления',
      path: '/matrix/families',
    },
    {
      key: 'selectionMatrix',
      title: 'Матрица выбора',
      description: 'Сравнение потоков, баллы и итоговые места',
      path: '/matrix/selection',
    },
  ];
  constructor() {
    void this.load();
  }
  selectedName(): string {
    const decision = this.selected();
    return decision
      ? (decision.snapshot.families.find((f) => f.id === decision.snapshot.selection.familyId)?.data
          .name ?? 'Не выбрано')
      : this.store.selection()
        ? this.store.familyName(this.store.selection()?.familyId)
        : 'Не выбрано';
  }
  private async load(): Promise<void> {
    try {
      const version = this.store.version()!;
      const decisions = (
        await this.store.api.all<Decision>(`/analyses/${version.analysisId}/decisions`)
      ).data;
      this.decisions.set(decisions);
      if (version.state === 'fixed')
        this.selected.set(decisions.find((decision) => decision.versionId === version.id) ?? null);
    } catch (error) {
      this.store.report(error);
    }
  }
  async selectDecision(id: string): Promise<void> {
    try {
      this.selected.set(
        (
          await this.store.api.get<Decision>(
            `/analyses/${this.store.version()!.analysisId}/decisions/${id}`,
          )
        ).data,
      );
    } catch (error) {
      this.store.report(error);
    }
  }
  async loadPreview(): Promise<void> {
    this.preview.set(null);
    this.store.error.set(null);
    try {
      const response = await this.store.api.get<ProtocolPreview>(
        `${this.store.versionPath}/protocol-preview`,
      );
      if (response.etag !== this.store.etag())
        throw new ApiError('Анализ изменился. Перечитайте его перед проверкой и фиксацией.', 412);
      this.preview.set(response.data);
      this.etag = response.etag;
    } catch (error) {
      this.store.report(error);
    }
  }
  async download(document = 'bundle'): Promise<void> {
    this.downloading.set(true);
    this.store.error.set(null);
    try {
      const decision = this.selected();
      if (decision === null && this.store.version()?.state === 'fixed') {
        throw new ApiError(
          'Дождитесь загрузки утверждённого комплекта или откройте его в списке решений.',
        );
      }
      const base = decision
        ? `/analyses/${decision.snapshot.version.analysisId}/decisions/${decision.id}`
        : this.store.versionPath;
      await this.store.api.download(
        `${base}/export?document=${document}${decision ? '' : '&draft=' + String(this.store.validation()?.canExportComplete !== true)}`,
        `pilot-flow-v${decision?.snapshot.version.versionNumber ?? this.store.version()?.versionNumber}-${document}.pdf`,
      );
    } catch (error) {
      this.store.report(error);
    } finally {
      this.downloading.set(false);
    }
  }
  async finalize(): Promise<void> {
    if (!this.confirm || !this.store.validation()?.canFinalize) return;
    const decision = await this.store.save<Decision>('/finalize', null, this.etag, 'POST');
    if (decision) {
      this.selected.set(decision);
      this.confirm = false;
      this.etag = this.store.etag();
      await this.load();
    }
  }
  async fork(): Promise<void> {
    const version = await this.store.save<Version>(
      '/fork',
      { reason: this.forkReason },
      this.etag,
      'POST',
    );
    if (version) {
      await this.store.open(version.analysisId, version.id);
      await this.router.navigateByUrl('/preparation');
    }
  }
}
