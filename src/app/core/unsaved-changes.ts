import { Injectable, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class UnsavedChanges {
  readonly dirty = signal(false);
  readonly asking = signal(false);
  reloadingEditor = false;
  private answer?: (leave: boolean) => void;

  confirmNavigation(): boolean | Promise<boolean> {
    if (!this.dirty()) return true;
    return new Promise<boolean>((resolve) => {
      this.answer = resolve;
      this.asking.set(true);
    });
  }

  choose(leave: boolean): void {
    if (leave) this.dirty.set(false);
    this.asking.set(false);
    this.answer?.(leave);
    this.answer = undefined;
  }
}
