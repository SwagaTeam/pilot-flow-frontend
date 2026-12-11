import { TestBed } from '@angular/core/testing';
import { UnsavedChanges } from './unsaved-changes';

describe('Leaving a worksheet with unsaved edits', () => {
  it('allows leaving an unchanged worksheet immediately', () => {
    expect(TestBed.inject(UnsavedChanges).confirmNavigation()).toBe(true);
  });
  it('keeps unsaved data when the user chooses to stay', async () => {
    const changes = TestBed.inject(UnsavedChanges);
    changes.dirty.set(true);
    const leaving = changes.confirmNavigation();
    expect(changes.asking()).toBe(true);
    changes.choose(false);
    expect(await leaving).toBe(false);
    expect(changes.dirty()).toBe(true);
  });
  it('only clears edits after an explicit choice to leave', async () => {
    const changes = TestBed.inject(UnsavedChanges);
    changes.dirty.set(true);
    const leaving = changes.confirmNavigation();
    changes.choose(true);
    expect(await leaving).toBe(true);
    expect(changes.dirty()).toBe(false);
  });
});
