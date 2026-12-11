import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { provideTaiga } from '@taiga-ui/core';
import { vi } from 'vitest';
import { routes } from '../app.routes';
import { PilotApi } from '../core/api';
import { AuthSession } from '../core/session';
import { ScoringAdminPage } from './scoring-admin';

it('loads the admin route and publishes the edited formula after confirmation', async () => {
  const formulas = {
    revenueShare: '1',
    margin: '1',
    salesGrowth: '1',
    load: '1',
    productionType: '1',
    labor: '1',
    total: 'load',
  };
  const session = {
    authenticated: signal(false),
    canEditScoring: signal(false),
    initialize: async () => {
      await Promise.resolve();
      session.authenticated.set(true);
      session.canEditScoring.set(true);
    },
  };
  const get = vi.fn(async () => ({ data: { version: 'v1', formulas } }));
  const write = vi.fn(async () => ({
    data: { version: 'v2', formulas: { ...formulas, load: '5' } },
  }));
  TestBed.configureTestingModule({
    providers: [
      provideTaiga({ mode: 'light', scrollbars: 'native' }),
      provideRouter(routes),
      { provide: AuthSession, useValue: session },
      { provide: PilotApi, useValue: { get, write } },
    ],
  });
  const harness = await RouterTestingHarness.create();
  const page = await harness.navigateByUrl('/admin', ScoringAdminPage);
  await harness.fixture.whenStable();
  harness.detectChanges();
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
