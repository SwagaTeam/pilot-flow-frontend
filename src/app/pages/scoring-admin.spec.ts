import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { provideTaiga } from '@taiga-ui/core';
import { vi } from 'vitest';
import { routes } from '../app.routes';
import { App } from '../app';
import { UnsavedChanges } from '../core/unsaved-changes';
import { ApiError, PilotApi } from '../core/api';
import { AuthSession } from '../core/session';
import { AnalysisStore } from '../core/store';
import { RulesPage } from './rules';
import { ScoringAdminPage } from './scoring-admin';

const formulas = {
  revenueShare: '1',
  margin: '1',
  salesGrowth: '1',
  load: '1',
  productionType: '1',
  labor: '1',
  total: 'load',
};

function setup(admin = true) {
  const session = {
    problem: signal(''),
    authenticated: signal(false),
    canEditScoring: signal(false),
    initialize: async () => {
      await Promise.resolve();
      session.authenticated.set(true);
      session.canEditScoring.set(admin);
    },
  };
  const get = vi.fn(async (_path: string) => ({ data: { version: 'v1', formulas } }));
  const write = vi.fn(async () => ({
    data: { version: 'v2', formulas: { ...formulas, load: '5' } },
  }));
  TestBed.configureTestingModule({
    providers: [
      provideTaiga({ mode: 'light', scrollbars: 'native' }),
      provideRouter(routes),
      { provide: AuthSession, useValue: session },
      { provide: PilotApi, useValue: { session, get, write, all: async () => ({ data: [] }) } },
    ],
  });
  return { get, write, session };
}

async function openEditor() {
  const mocks = setup();
  const harness = await RouterTestingHarness.create();
  const page = await harness.navigateByUrl('/admin', ScoringAdminPage);
  await harness.fixture.whenStable();
  harness.detectChanges();
  return { ...mocks, page, harness };
}

it('opens the editor in the application shell without a selected analysis', async () => {
  const { get } = setup();
  const fixture = TestBed.createComponent(App);
  fixture.detectChanges();
  await TestBed.inject(Router).navigateByUrl('/admin');
  fixture.detectChanges();
  await fixture.whenStable();
  fixture.detectChanges();
  expect(get).toHaveBeenCalledWith('/admin/scoring-rules');
  expect(fixture.nativeElement.querySelectorAll('textarea')).toHaveLength(7);
  expect(fixture.nativeElement.textContent).not.toContain('Откройте анализ предприятия');
});

it('hides the menu entry and redirects a non-admin before loading formulas', async () => {
  const { get } = setup(false);
  const fixture = TestBed.createComponent(App);
  fixture.detectChanges();
  const router = TestBed.inject(Router);
  await router.navigateByUrl('/admin/scoring');
  await fixture.whenStable();
  fixture.detectChanges();
  expect(router.url).toBe('/connection');
  expect(fixture.nativeElement.querySelector('a[href*="/admin"]')).toBeNull();
  expect(get).not.toHaveBeenCalledWith('/admin/scoring-rules');
});

it('shows the saved version formulas in criterion order without admin access', async () => {
  const get = vi.fn(async () => ({
    data: {
      version: 'custom-saved',
      policies: [
        { code: 'total', description: 'load * 2', status: 'source' },
        { code: 'load', description: 'if(value >= 50, 2, 1)', status: 'source' },
      ],
    },
  }));
  const store = {
    api: { get, session: { canEditScoring: signal(false) } },
    busy: signal(true),
    version: signal<{ rulesVersion: string } | null>(null),
  };
  TestBed.configureTestingModule({
    providers: [
      provideTaiga({ mode: 'light', scrollbars: 'native' }),
      provideRouter([]),
      { provide: AnalysisStore, useValue: store },
    ],
  });
  const fixture = TestBed.createComponent(RulesPage);
  fixture.detectChanges();
  await fixture.whenStable();
  expect(get).not.toHaveBeenCalled();
  store.version.set({ rulesVersion: 'custom-saved' });
  store.busy.set(false);
  await fixture.whenStable();
  fixture.detectChanges();
  expect(get).toHaveBeenCalledWith('/rules/custom-saved');
  const code = fixture.nativeElement.querySelectorAll('code') as NodeListOf<HTMLElement>;
  expect(Array.from(code, (element) => element.textContent)).toEqual([
    'if(value >= 50, 2, 1)',
    'load * 2',
  ]);
  expect(fixture.nativeElement.textContent).not.toContain('Правило из методики');
  expect(fixture.nativeElement.querySelector('a[href*="/admin"]')).toBeNull();
});

it('loads the admin route and publishes the edited formula after confirmation', async () => {
  const { harness, page, write } = await openEditor();
  const editor =
    harness.routeNativeElement?.querySelector<HTMLTextAreaElement>('textarea#load-formula');
  expect(editor?.value).toBe('1');
  editor!.value = '5';
  editor!.dispatchEvent(new Event('input'));
  await page.publish();
  expect(write).not.toHaveBeenCalled();
  page.confirmed = true;
  await page.publish();
  expect(write).toHaveBeenCalledWith('PUT', '/admin/scoring-rules', {
    version: 'v1',
    formulas: { ...formulas, load: '5' },
  });
  expect(page.feedback()).toContain('Формулы опубликованы');
});

it('preserves the draft after a validation error and clears confirmation on edits', async () => {
  const { page, write, harness } = await openEditor();
  const changes = TestBed.inject(UnsavedChanges);
  page.edit('load', null);
  expect(page.canPublish()).toBe(false);
  page.edit('load', 'wrong');
  page.confirmed = true;
  write.mockRejectedValueOnce(
    new ApiError('Ошибка', 422, [
      {
        path: '/formulas/load',
        message: 'Неизвестная переменная',
        code: 'INVALID_SCORING_FORMULA',
        severity: 'error',
        suggestion: '',
        entityId: null,
      },
    ]),
  );
  await page.publish();
  expect(page.formulas()?.load).toBe('wrong');
  expect(page.fieldErrors().load).toContain('Неизвестная');
  harness.detectChanges();
  await harness.fixture.whenStable();
  expect(document.activeElement?.id).toBe('load-formula');
  expect(page.confirmed).toBe(false);
  expect(page.canPublish()).toBe(false);
  expect(changes.dirty()).toBe(true);
  page.edit('load', formulas.load);
  expect(page.modified()).toHaveLength(0);
  expect(changes.dirty()).toBe(false);
});

it('keeps only local changes when newer rules are fetched after a conflict', async () => {
  const { page, get, write } = await openEditor();
  page.edit('load', '5');
  page.confirmed = true;
  write.mockRejectedValueOnce(new ApiError('Конфликт', 409));
  await page.publish();
  expect(page.stale()).toBe(true);
  expect(page.canPublish()).toBe(false);
  get.mockResolvedValueOnce({
    data: { version: 'v3', formulas: { ...formulas, load: '3', margin: '4' } },
  });
  await page.load();
  expect(page.current()?.formulas.load).toBe('3');
  expect(page.formulas()).toEqual({ ...formulas, margin: '4', load: '5' });
  expect(page.confirmed).toBe(false);
  expect(page.canPublish()).toBe(true);
  page.confirmed = true;
  await page.publish();
  expect(write).toHaveBeenLastCalledWith('PUT', '/admin/scoring-rules', {
    version: 'v3',
    formulas: { ...formulas, load: '5', margin: '4' },
  });
});

it('blocks publication when the client role is revoked mid-edit', async () => {
  const { page, session, write } = await openEditor();
  page.edit('load', '5');
  page.confirmed = true;
  session.canEditScoring.set(false);
  await page.publish();
  expect(write).not.toHaveBeenCalled();
});
