import { TuiInput } from '@taiga-ui/core';
import { Component, input } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DatePipe } from '@angular/common';
import { Evidence } from '../core/models';

@Component({
  selector: 'pf-evidence-editor',
  imports: [TuiInput, FormsModule, DatePipe],
  templateUrl: './evidence-editor.html',
  styleUrl: './evidence-editor.scss',
})
export class EvidenceEditor {
  readonly evidence = input.required<Evidence>();
  readonly title = input('Откуда взяты данные');
  readonly compact = input(false);
  readonly inline = input(false);
  setDate(side: 'start' | 'end', value: string): void {
    const evidence = this.evidence();
    const period = { ...(evidence.period ?? { start: '', end: '' }), [side]: value };
    evidence.period = period.start || period.end ? period : null;
  }
}
