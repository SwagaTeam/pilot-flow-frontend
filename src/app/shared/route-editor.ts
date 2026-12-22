import { RouterLink } from '@angular/router';
import {
  CdkDrag,
  CdkDragDrop,
  CdkDragHandle,
  CdkDragPreview,
  CdkDropList,
  moveItemInArray,
} from '@angular/cdk/drag-drop';
import { TuiSelect, TuiChevron } from '@taiga-ui/kit';
import { TuiDataList, TuiInput, TuiButton, TuiIcon, TuiNotification } from '@taiga-ui/core';
import { ChoiceLabel } from './choice-label';
import { DecimalInput } from './decimal-input';
import { Component, computed, inject, input } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Operation, Route, RouteStep } from '../core/models';
import { emptyEvidence } from '../core/model-defaults';
import { EvidenceEditor } from './evidence-editor';
import { EditForm } from './edit-form';

@Component({
  selector: 'pf-route-editor',
  imports: [
    RouterLink,
    CdkDrag,
    CdkDragHandle,
    CdkDragPreview,
    CdkDropList,
    TuiSelect,
    TuiChevron,
    TuiDataList,
    TuiInput,
    TuiButton,
    TuiIcon,
    TuiNotification,
    ChoiceLabel,
    DecimalInput,
    FormsModule,
    EvidenceEditor,
  ],
  templateUrl: './route-editor.html',
  styleUrl: './route-editor.scss',
})
export class RouteEditor {
  private readonly editForm = inject(EditForm, { optional: true });
  readonly operationChoices = computed(() =>
    this.operations().map((operation) => ({ value: operation.id, label: operation.data.name })),
  );
  readonly route = input.required<Route>();
  readonly operations = input.required<Operation[]>();
  readonly disabled = input(false);
  add(): void {
    if (this.disabled() || !this.operations().length) return;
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
    this.reorder(index, index + direction);
  }
  drop(event: CdkDragDrop<RouteStep[]>): void {
    if (event.isPointerOverContainer) {
      this.reorder(event.previousIndex, event.currentIndex);
    }
  }
  private reorder(from: number, to: number): void {
    const steps = this.route().steps;
    if (
      this.disabled() ||
      from === to ||
      from < 0 ||
      from >= steps.length ||
      to < 0 ||
      to >= steps.length
    ) {
      return;
    }
    moveItemInArray(steps, from, to);
    this.numberSteps();
    this.editForm?.changed();
  }
  remove(index: number): void {
    if (this.disabled()) return;
    this.route().steps.splice(index, 1);
    this.numberSteps();
  }
  private numberSteps(): void {
    this.route().steps.forEach((step, index) => {
      step.position = index + 1;
    });
  }
}
