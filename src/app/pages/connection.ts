import { TuiButton, TuiInput } from '@taiga-ui/core';
import { TuiButtonLoading, TuiBadge } from '@taiga-ui/kit';
import { TuiTable } from '@taiga-ui/addon-table';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DatePipe } from '@angular/common';
import { Router } from '@angular/router';
import { AnalysisStore } from '../core/store';
import { emptyAnalysis } from '../core/model-defaults';
import { Analysis, Version, Identity } from '../core/models';
import { PageHeading } from '../shared/ui';

@Component({
  selector: 'pf-connection',
  imports: [
    TuiButton,
    TuiInput,
    TuiButtonLoading,
    TuiBadge,
    TuiTable,
    FormsModule,
    DatePipe,
    PageHeading,
  ],
  templateUrl: './connection.html',
})
export class ConnectionPage {
  readonly store = inject(AnalysisStore);
  readonly session = this.store.api.session;
  private readonly router = inject(Router);
  title = '';
  search = '';
  appliedSearch = '';
  readonly analyses = signal<Analysis[]>([]);
  readonly versions = signal<Version[]>([]);
  readonly selectedAnalysis = signal<Analysis | null>(null);
  readonly busy = signal(false);
  readonly creating = signal(false);

  constructor() {
    if (this.session.authenticated()) void this.load();
  }
  async load(): Promise<void> {
    await this.run(() => this.readAnalyses());
  }
  private async readAnalyses(): Promise<void> {
    const query = this.search.trim();
    const [analyses, identity] = await Promise.all([
      this.store.api.all<Analysis>(`/analyses?q=${encodeURIComponent(query)}`),
      this.store.api.get<Identity>('/me'),
    ]);
    this.appliedSearch = query;
    this.selectedAnalysis.set(null);
    this.analyses.set(
      analyses.data.sort(
        (a, b) => Date.parse(b.version.updatedAt) - Date.parse(a.version.updatedAt),
      ),
    );
    this.store.identity.set(identity.data);
  }
  async history(analysis: Analysis): Promise<void> {
    if (this.selectedAnalysis()?.id === analysis.id) {
      this.selectedAnalysis.set(null);
      return;
    }
    await this.run(async () => {
      const current = await this.store.api.get<Analysis>(`/analyses/${analysis.id}`);
      const versions = await this.store.api.all<Version>(`/analyses/${analysis.id}/versions`);
      this.selectedAnalysis.set(current.data);
      this.versions.set(versions.data.sort((a, b) => b.versionNumber - a.versionNumber));
    });
  }
  async open(analysis: Analysis, version = analysis.version): Promise<void> {
    await this.run(async () => {
      await this.store.open(analysis.id, version.id);
      if (!this.store.error())
        await this.router.navigateByUrl(version.state === 'fixed' ? '/documents' : '/preparation');
    });
  }
  async create(): Promise<void> {
    if (!this.title.trim() || this.busy()) return;
    await this.run(async () => {
      const analysis = (
        await this.store.api.write<Analysis>('POST', '/analyses', {
          data: { ...emptyAnalysis(), title: this.title.trim() },
        })
      ).data;
      await this.store.open(analysis.id, analysis.version.id);
      if (!this.store.error()) await this.router.navigateByUrl('/preparation');
    });
  }
  async logout(): Promise<void> {
    this.store.clear();
    this.analyses.set([]);
    this.versions.set([]);
    this.selectedAnalysis.set(null);
    await this.session.logout();
  }
  private async run(action: () => Promise<void>): Promise<void> {
    this.busy.set(true);
    this.store.error.set(null);
    try {
      await action();
    } catch (error) {
      this.store.report(error);
    } finally {
      this.busy.set(false);
    }
  }
}
