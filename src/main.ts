import { inject, provideAppInitializer } from '@angular/core';
import { AuthSession } from './app/core/session';
import { provideTaiga } from '@taiga-ui/core';
import { TUI_DEFAULT_LANGUAGE, TUI_RUSSIAN_LANGUAGE } from '@taiga-ui/i18n';
import { bootstrapApplication } from '@angular/platform-browser';
import { provideHttpClient } from '@angular/common/http';
import { provideRouter, RouteReuseStrategy, withInMemoryScrolling } from '@angular/router';
import { EntityRouteReuseStrategy } from './app/core/entity-route-reuse';
import { APP_CONFIG, defaultConfig } from './app/core/config';
import { App } from './app/app';
import { routes } from './app/app.routes';

async function start(): Promise<void> {
  const response = await fetch(new URL('config.json', document.baseURI));
  if (!response.ok) throw new Error('Не удалось загрузить конфигурацию приложения.');
  const config = { ...defaultConfig, ...(await response.json()) };
  config.apiBaseUrl = new URL(config.apiBaseUrl, document.baseURI).href.replace(/\/$/, '');
  await bootstrapApplication(App, {
    providers: [
      provideTaiga({ mode: 'light', scrollbars: 'native' }),
      { provide: TUI_DEFAULT_LANGUAGE, useValue: TUI_RUSSIAN_LANGUAGE },
      provideHttpClient(),
      provideAppInitializer(() => inject(AuthSession).initialize()),
      { provide: APP_CONFIG, useValue: config },
      provideRouter(routes, withInMemoryScrolling({ scrollPositionRestoration: 'top' })),
      { provide: RouteReuseStrategy, useClass: EntityRouteReuseStrategy },
    ],
  });
}
void start().catch((error: unknown) => {
  console.error(error);
  document.querySelector('pf-root')!.textContent =
    'Не удалось запустить приложение. Проверьте подключение и обновите страницу.';
});
