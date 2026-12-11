import { Directive, OnDestroy, inject } from '@angular/core';
import { AnalysisStore } from '../core/store';
import { UnsavedChanges } from '../core/unsaved-changes';

/** Includes changes in nested editors whose controls are standalone from NgForm. */
@Directive({
  selector: 'form[pfEditForm]',
  host: {
    '(input)': 'changed()',
    '(change)': 'changed()',
    '(click)': 'buttonChanged($event)',
  },
})
export class EditForm implements OnDestroy {
  private readonly changes = inject(UnsavedChanges);
  private readonly store = inject(AnalysisStore);

  changed(): void {
    if (this.store.writable()) {
      this.changes.dirty.set(true);
      this.store.notice.set('');
    }
  }

  buttonChanged(event: MouseEvent): void {
    const target = event.target as HTMLElement;
    if (target.closest('button[type="button"][data-changes]')) this.changed();
  }

  ngOnDestroy(): void {
    this.changes.dirty.set(false);
  }
}
