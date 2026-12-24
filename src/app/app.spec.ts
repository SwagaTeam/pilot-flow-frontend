import { AnalysisReader } from './core/analysis-reader';
import { AuthSession } from './core/session';
import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { provideRouter, RouteReuseStrategy, Router } from '@angular/router';
import { App } from './app';
import { EntityRouteReuseStrategy } from './core/entity-route-reuse';
import { RouterTestingHarness } from '@angular/router/testing';
import examples from '../testing/contract-examples.json';
import { routes } from './app.routes';
import { PilotApi } from './core/api';
import { AnalysisStore } from './core/store';
import { readContractExample } from '../testing/contract-reader';
import { provideTaiga, TuiDialogService } from '@taiga-ui/core';
import { UnsavedChanges } from './core/unsaved-changes';
import { Subject } from 'rxjs';
import { vi } from 'vitest';

describe('Pilot Flow route integration', () => {
  it('keeps unsaved data on the primary confirmation action and discards only after the explicit alternative', async () => {
    const session = {
      authenticated: signal(false),
      canEditScoring: signal(false),
      problem: signal(''),
      initialize: async () => undefined,
    };
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes),
        { provide: AuthSession, useValue: session },
        { provide: PilotApi, useValue: { session } },
      ],
    });
    const response = new Subject<boolean>();
    const open = vi
      .spyOn(TestBed.inject(TuiDialogService), 'open')
      .mockReturnValue(response.asObservable());
    const fixture = TestBed.createComponent(App);
    const changes = TestBed.inject(UnsavedChanges);
    fixture.detectChanges();
    changes.dirty.set(true);
    const staying = changes.confirmNavigation();
    fixture.detectChanges();
    expect(open).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        data: expect.objectContaining({ yes: 'Остаться на листе', no: 'Уйти без сохранения' }),
      }),
    );
    response.next(true);
    response.complete();
    expect(await staying).toBe(false);
    expect(changes.dirty()).toBe(true);
    fixture.detectChanges();
    const discard = new Subject<boolean>();
    open.mockReturnValue(discard.asObservable());
    const leaving = changes.confirmNavigation();
    fixture.detectChanges();
    discard.next(false);
    discard.complete();
    expect(await leaving).toBe(true);
    expect(changes.dirty()).toBe(false);
  });
  beforeEach(() =>
    TestBed.configureTestingModule({
      providers: [provideTaiga({ mode: 'light', scrollbars: 'native' })],
    }),
  );
  it('redirects a protected deep link to a standalone login without the application layout', async () => {
    const session = {
      authenticated: signal(false),
      canEditScoring: signal(false),
      problem: signal(''),
      initialize: async () => undefined,
    };
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes),
        { provide: AuthSession, useValue: session },
        { provide: PilotApi, useValue: { session } },
      ],
    });
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const router = TestBed.inject(Router);
    await router.navigateByUrl('/operations');
    await fixture.whenStable();
    fixture.detectChanges();
    expect(router.url).toBe('/login?returnUrl=%2Foperations');
    expect(fixture.nativeElement.querySelector('h1')?.textContent).toContain('Вход в систему');
    expect(fixture.nativeElement.querySelector('header')).toBeNull();
    expect(fixture.nativeElement.querySelector('aside')).toBeNull();
    expect(fixture.nativeElement.querySelector('footer')).toBeNull();
  });

  it('opens the base methodology from My analyses without selecting an analysis', async () => {
    const session = {
      authenticated: signal(true),
      canEditScoring: signal(false),
      problem: signal(''),
      initialize: async () => undefined,
    };
    const get = vi.fn(async (path: string) => ({
      data: readContractExample(examples, path),
    }));
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes),
        { provide: AuthSession, useValue: session },
        { provide: PilotApi, useValue: { session, get, all: async () => ({ data: [] }) } },
      ],
    });
    const fixture = TestBed.createComponent(App);
    const router = TestBed.inject(Router);
    fixture.detectChanges();
    await router.navigateByUrl('/connection');
    await fixture.whenStable();
    await router.navigateByUrl('/rules');
    await fixture.whenStable();
    fixture.detectChanges();
    expect(TestBed.inject(AnalysisStore).version()).toBeNull();
    expect(TestBed.inject(AnalysisStore).error()).toBeNull();
    expect(get).toHaveBeenCalledWith('/rules/fck-2026-mr11-v2');
    expect(fixture.nativeElement.textContent).toContain('Показана базовая методика');
    const table: HTMLTableElement = fixture.nativeElement.querySelector('pf-rules table');
    expect(Array.from(table.tHead!.rows[0].cells, (cell) => cell.textContent.trim())).toEqual([
      'Критерий',
      'Условие',
      'Баллы',
    ]);
    expect(table.tBodies).toHaveLength(6);
    expect(Array.from(table.tBodies, (body) => body.rows.length)).toEqual([3, 3, 3, 3, 4, 3]);
    for (const body of Array.from(table.tBodies)) {
      expect(body.rows[0].cells[0].rowSpan).toBe(body.rows.length);
      for (const row of Array.from(body.rows)) {
        expect(row.querySelectorAll('td')).toHaveLength(2);
        expect(row.lastElementChild?.textContent?.trim()).toMatch(/^\d(,5)?$/);
      }
    }
    const toggle: HTMLButtonElement = fixture.nativeElement.querySelector('.scale button');
    toggle.click();
    fixture.detectChanges();
    expect(table.querySelectorAll('tr.example-match')).toHaveLength(6);
    toggle.click();
    fixture.detectChanges();
    expect(table.querySelectorAll('tr.example-match')).toHaveLength(0);
    expect(fixture.nativeElement.querySelector('.example .sum dd').textContent).toContain(
      '11 баллов',
    );
  });

  it('redirects an authenticated deep link without an analysis before sending requests', async () => {
    sessionStorage.removeItem('pilot-flow.analysis');
    const session = {
      authenticated: signal(true),
      canEditScoring: signal(false),
      initialize: async () => undefined,
    };
    const get = vi.fn();
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes),
        { provide: AuthSession, useValue: session },
        {
          provide: PilotApi,
          useValue: { session, get, all: async () => ({ data: [], etag: null }) },
        },
      ],
    });
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/families');
    expect(TestBed.inject(Router).url).toBe('/connection');
    expect(get.mock.calls).toEqual([['/me']]);
  });

  it('returns to analyses when the saved version cannot be loaded', async () => {
    sessionStorage.setItem(
      'pilot-flow.analysis',
      JSON.stringify({ analysisId: 'analysis', versionId: 'version' }),
    );
    const session = {
      authenticated: signal(true),
      canEditScoring: signal(false),
      initialize: async () => undefined,
    };
    const get = vi.fn(async () => ({ data: {}, etag: null }));
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes),
        { provide: AuthSession, useValue: session },
        {
          provide: AnalysisReader,
          useValue: {
            load: async () => {
              throw new Error('Анализ недоступен');
            },
          },
        },
        {
          provide: PilotApi,
          useValue: { session, get, all: async () => ({ data: [], etag: null }) },
        },
      ],
    });
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/families');
    expect(TestBed.inject(Router).url).toBe('/connection');
    expect(get.mock.calls).toEqual([['/me']]);
    sessionStorage.removeItem('pilot-flow.analysis');
  });

  it('waits for analysis restoration before requesting family suggestions', async () => {
    const analysisId = '00000000-0000-4000-8000-000000000001';
    const versionId = '00000000-0000-4000-8000-000000000011';
    sessionStorage.setItem('pilot-flow.analysis', JSON.stringify({ analysisId, versionId }));
    const session = {
      authenticated: signal(true),
      canEditScoring: signal(false),
      initialize: async () => undefined,
    };
    const get = vi.fn(async (path: string) => ({
      data: readContractExample(examples, path),
      etag: null,
    }));
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes),
        { provide: AuthSession, useValue: session },
        {
          provide: PilotApi,
          useValue: {
            session,
            get,
            all: async (path: string) => ({
              data: (readContractExample(examples, path + '?limit=1000') as { items: unknown[] })
                .items,
              etag: null,
            }),
          },
        },
      ],
    });
    const reader = TestBed.inject(AnalysisReader);
    const load = reader.load.bind(reader);
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    vi.spyOn(reader, 'load').mockImplementation(async (path) => {
      await gate;
      return load(path);
    });
    const harness = await RouterTestingHarness.create();
    const navigation = harness.navigateByUrl('/families');
    expect(get).not.toHaveBeenCalled();
    release();
    await navigation;
    await harness.fixture.whenStable();
    expect(get).toHaveBeenCalledWith(
      `/analyses/${analysisId}/versions/${versionId}/family-suggestions`,
    );
    expect(get.mock.calls.every(([path]) => path.includes('//') == false)).toBe(true);
    sessionStorage.removeItem('pilot-flow.analysis');
  });

  it('renders each workflow page with contract data, including deep links', async () => {
    const session = {
      authenticated: signal(true),
      canEditScoring: signal(false),
      initialize: async () => undefined,
    };
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes),
        { provide: AuthSession, useValue: session },
        { provide: RouteReuseStrategy, useClass: EntityRouteReuseStrategy },
        {
          provide: PilotApi,
          useValue: {
            session,
            all: async (path: string) => ({
              data: (readContractExample(examples, path + '?limit=1000') as { items: unknown[] })
                .items,
              etag: null,
            }),
            get: async (path: string) => ({
              data: readContractExample(examples, path),
              etag: null,
            }),
          },
        },
      ],
    });
    const store = TestBed.inject(AnalysisStore);
    await store.open(
      '00000000-0000-4000-8000-000000000001',
      '00000000-0000-4000-8000-000000000011',
    );
    expect(store.error()).toBeNull();
    const harness = await RouterTestingHarness.create();
    const pages = [
      ['/preparation', 'О предприятии'],
      ['/products', 'Продукция и выручка'],
      ['/products/new', 'Добавить продукцию'],
      ['/products/00000000-0000-4000-8000-000000000026', 'Заполнить данные изделия'],
      ['/routes', 'Порядок изготовления продукции'],
      ['/routes/00000000-0000-4000-8000-000000000021', 'Порядок изготовления изделия'],
      ['/families', 'Группы продукции'],
      ['/families/00000000-0000-4000-8000-000000000031', 'Группа продукции'],
      ['/assignments/00000000-0000-4000-8000-000000000022', 'В какую группу включить изделие'],
      ['/admission', 'Какие потоки участвуют в сравнении'],
      ['/comparison', 'Показатели и сравнение потоков'],
      ['/metrics/00000000-0000-4000-8000-000000000031', 'Показатели потока'],
      ['/selection', 'Выбор пилотного потока'],
      ['/documents', 'Протокол и печать'],
      ['/protocol', 'Реквизиты протокола'],
      ['/matrix/operations', 'Матрица операций'],
      ['/matrix/families', 'Матрица семейств'],
      ['/matrix/selection', 'Матрица выбора'],
      ['/validation', 'Что осталось заполнить'],
      ['/operations', 'Список производственных операций'],
      ['/operations/new', 'Новая операция'],
      ['/rules', 'Как считаются баллы'],
      ['/connection', 'Мои анализы'],
    ];
    for (const [url, title] of pages) {
      await harness.navigateByUrl(url);
      await harness.fixture.whenStable();
      harness.detectChanges();
      expect(harness.routeNativeElement?.querySelector('h1')?.textContent, url).toContain(title);
    }
    expect(store.error()).toBeNull();
  });
});
