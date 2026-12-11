import { Component, input } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Evidence } from '../core/models';

@Component({
  selector: 'pf-evidence-editor',
  imports: [FormsModule],
  templateUrl: './evidence-editor.html',
})
export class EvidenceEditor {
  readonly evidence = input.required<Evidence>();
  readonly title = input('Подтверждение данных');
  setDate(side: 'start' | 'end', value: string): void {
    const evidence = this.evidence();
    const period = { ...(evidence.period ?? { start: '', end: '' }), [side]: value };
    evidence.period = period.start || period.end ? period : null;
  }
}
