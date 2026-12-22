import { RouterLink } from '@angular/router';
import { TuiTable } from '@taiga-ui/addon-table';
import { TuiSelect, TuiChevron } from '@taiga-ui/kit';
import { TuiDataList, TuiInput, TuiButton, TuiNotification } from '@taiga-ui/core';
import { ChoiceLabel } from './choice-label';
import { DecimalInput } from './decimal-input';
import { Component, computed, input } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Operation, Route } from '../core/models';
import { emptyEvidence } from '../core/model-defaults';
import { EvidenceEditor } from './evidence-editor';

@Component({
  selector: 'pf-route-editor',
  imports: [
    RouterLink,
    TuiTable,
    TuiSelect,
    TuiChevron,
    TuiDataList,
    TuiInput,
    TuiButton,
    TuiNotification,
    ChoiceLabel,
    DecimalInput,
    FormsModule,
    EvidenceEditor,
  ],
  templateUrl: './route-editor.html',
})
export class RouteEditor {
  readonly operationChoices = computed(() =>
    this.operations().map((operation) => ({ value: operation.id, label: operation.data.name })),
  );
  readonly route = input.required<Route>();
  readonly operations = input.required<Operation[]>();
  readonly disabled = input(false);
  add(): void {
    this.route().steps.push({
      occurrenceId: crypto.randomUUID(),
      operationId: this.operations()[0]?.id ?? '',
      position: this.route().steps.length + 1,
      durationHours: null,
      workplaceName: null,
      evidence: emptyEvidence(),
    });
  }
  move(index: number, direction: number): void {
    const steps = this.route().steps;
    [steps[index], steps[index + direction]] = [steps[index + direction], steps[index]];
    this.numberSteps();
  }
  remove(index: number): void {
    this.route().steps.splice(index, 1);
    this.numberSteps();
  }
  private numberSteps(): void {
    this.route().steps.forEach((step, index) => {
      step.position = index + 1;
    });
  }
}
