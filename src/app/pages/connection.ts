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
  imports: [FormsModule, DatePipe, PageHeading],
  templateUrl: './connection.html',
})
export class ConnectionPage {
  readonly store = inject(AnalysisStore);
  readonly session = this.store.api.session;
  private readonly router = inject(Router);
  username = '';
  password = '';
  token = '';
  title = '';
  search = '';
  readonly analyses = signal<Analysis[]>([]);
  readonly versions = signal<Version[]>([]);
  readonly selectedAnalysis = signal<Analysis | null>(null);
  readonly busy = signal(false);

  constructor() {
    if (this.session.authenticated()) void this.load();
  }
  async login(manualToken = false): Promise<void> {
    await this.run(async () => {
      this.store.clear();
      if (manualToken) this.store.api.connect(this.token);
      else await this.session.login(this.username, this.password);
      this.password = '';
      this.token = '';
      await this.readAnalyses();
    });
    this.password = '';
  }
  async load(): Promise<void> {
    await this.run(() => this.readAnalyses());
  }
  private async readAnalyses(): Promise<void> {
    const [analyses, identity] = await Promise.all([
      this.store.api.all<Analysis>(`/analyses?q=${encodeURIComponent(this.search)}`),
      this.store.api.get<Identity>('/me'),
    ]);
    this.analyses.set(analyses.data);
    this.store.identity.set(identity.data);
  }
  async history(analysis: Analysis): Promise<void> {
    await this.run(async () => {
      const current = await this.store.api.get<Analysis>(`/analyses/${analysis.id}`);
      const versions = await this.store.api.all<Version>(`/analyses/${analysis.id}/versions`);
      this.selectedAnalysis.set(current.data);
      this.versions.set(versions.data);
    });
  }
  async open(analysis: Analysis, version = analysis.version): Promise<void> {
    await this.run(async () => {
      await this.store.open(analysis.id, version.id);
      if (!this.store.error()) await this.router.navigateByUrl('/preparation');
    });
  }
  async create(): Promise<void> {
    await this.run(async () => {
      const analysis = (
        await this.store.api.write<Analysis>('POST', '/analyses', {
          data: { ...emptyAnalysis(), title: this.title },
        })
      ).data;
      await this.store.open(analysis.id, analysis.version.id);
      if (!this.store.error()) await this.router.navigateByUrl('/preparation');
    });
  }
  logout(): void {
    this.session.logout();
    this.store.clear();
    this.analyses.set([]);
    this.versions.set([]);
    this.selectedAnalysis.set(null);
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
