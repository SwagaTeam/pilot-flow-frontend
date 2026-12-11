import { Component, inject, signal } from '@angular/core';
import { AnalysisStore } from '../core/store';
import { RuleSet } from '../core/models';
import { PageHeading } from '../shared/ui';

@Component({
  selector: 'pf-rules',
  imports: [PageHeading],
  template: `
    <pf-page-heading
      title="Правила расчёта"
      subtitle="Версия правил закреплена за открытым анализом."
    />
    @if (rules(); as rules) {
      <p>{{ rules.version }} · {{ rules.source }}</p>
      @for (policy of rules.policies; track policy.code) {
        <div class="callout">
          <strong>{{ policy.code }}</strong>
          <p>{{ policy.description }}</p>
          <small>{{ policy.status }}</small>
        </div>
      }
    }
  `,
})
export class RulesPage {
  private readonly store = inject(AnalysisStore);
  readonly rules = signal<RuleSet | null>(null);
  constructor() {
    void this.load();
  }
  private async load(): Promise<void> {
    try {
      this.rules.set(
        (
          await this.store.api.get<RuleSet>(
            `/rules/${encodeURIComponent(this.store.version()!.rulesVersion)}`,
          )
        ).data,
      );
    } catch (error) {
      this.store.report(error);
    }
  }
}
