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

describe('Pilot Flow route integration', () => {
  it('redirects a protected deep link to a standalone login without the application layout', async () => {
    const session = {
      authenticated: signal(false),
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

  it('renders each workflow page with contract data, including deep links', async () => {
    const session = { authenticated: signal(true), initialize: async () => undefined };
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
      ['/operations/new', 'Список производственных операций'],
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
