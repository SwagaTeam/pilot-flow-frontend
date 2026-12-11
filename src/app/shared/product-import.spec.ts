import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { vi } from 'vitest';
import { ProductImport } from './product-import';
import { AnalysisStore } from '../core/store';
import { UnsavedChanges } from '../core/unsaved-changes';
import { emptyAnalysis } from '../core/model-defaults';
import { ApiError } from '../core/api';

describe('Saving a pasted product table', () => {
  function setup() {
    const saving = signal(false);
    const error = signal<unknown>(null);
    const store = {
      version: signal({ data: emptyAnalysis() }),
      versionPath: '/analyses/a/versions/v',
      etag: signal('r1'),
      saving,
      error,
      notice: signal(''),
      writable: () => !saving(),
      api: { write: vi.fn() },
      open: vi.fn(async () => {
        store.etag.set('r2');
      }),
      report: (failure: unknown) => error.set(failure),
    };
    TestBed.configureTestingModule({ providers: [{ provide: AnalysisStore, useValue: store }] });
    const importer = TestBed.runInInjectionContext(() => new ProductImport());
    importer.text = 'Изделие А\t100\t50\nИзделие Б\t200\t90';
    importer.check();
    return { importer, store, changes: TestBed.inject(UnsavedChanges) };
  }
  it('retains failed rows after a revision conflict and never resends confirmed rows', async () => {
    const { importer, store, changes } = setup();
    store.api.write
      .mockResolvedValueOnce({ data: {}, etag: 'r2' })
      .mockRejectedValueOnce(new ApiError('Conflict', 412));
    await importer.save();
    expect(importer.preview()?.rows.map((row) => row.name)).toEqual(['Изделие Б']);
    expect(changes.dirty()).toBe(true);
    expect(store.saving()).toBe(false);
    expect(store.api.write.mock.calls[1][3]).toBe('r2');
    store.api.write.mockResolvedValueOnce({ data: {}, etag: 'r3' });
    await importer.save();
    expect(store.api.write.mock.calls.map((call) => call[2].name)).toEqual([
      'Изделие А',
      'Изделие Б',
      'Изделие Б',
    ]);
    expect(changes.dirty()).toBe(false);
  });
  it('requires review after a lost response because the last row may already exist', async () => {
    const { importer, store } = setup();
    store.api.write.mockRejectedValueOnce(new ApiError('Connection lost', 0));
    await importer.save();
    expect(importer.uncertain()).toBe(true);
    await importer.save();
    expect(store.api.write).toHaveBeenCalledTimes(1);
  });
  it('does not write invalid preview data', async () => {
    const { importer, store } = setup();
    importer.text = 'Изделие\tОшибка\t50';
    importer.check();
    await importer.save();
    expect(store.api.write).not.toHaveBeenCalled();
  });
});
