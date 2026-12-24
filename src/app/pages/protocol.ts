import { TuiInput, TuiButton } from '@taiga-ui/core';
import { TuiTextarea } from '@taiga-ui/kit';
import { EditForm } from '../shared/edit-form';
import { Component, inject } from '@angular/core';
import { rankingSummary } from '../shared/ranking-summary';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AnalysisStore } from '../core/store';
import { ProtocolInput } from '../core/models';
import { PageHeading } from '../shared/ui';

@Component({
  selector: 'pf-protocol',
  imports: [TuiInput, TuiButton, TuiTextarea, EditForm, FormsModule, RouterLink, PageHeading],
  templateUrl: './protocol.html',
})
export class ProtocolPage {
  readonly store = inject(AnalysisStore);
  private readonly router = inject(Router);
  readonly draft: ProtocolInput = structuredClone(
    this.store.protocol() ?? {
      agreementNumber: null,
      agreementDate: null,
      enterpriseParty: null,
      partnerParty: null,
      signingPlace: null,
      protocolDate: null,
      preparedBy: { fullName: null, position: null },
      approvedBy: { fullName: null, position: null },
      conclusions: null,
      protocolNumber: null,
    },
  );
  summary(): string {
    const selection = this.store.selection();
    if (selection && selection.mode !== 'ranked') return '';
    return rankingSummary(
      this.store.evaluation()?.families ?? [],
      (id) => this.store.familyName(id),
      selection?.familyId,
    );
  }
  private readonly etag = this.store.etag();
  async save(): Promise<void> {
    await this.store.save('/protocol', this.draft, this.etag);
    if (!this.store.error()) await this.router.navigateByUrl('/documents');
  }
}
