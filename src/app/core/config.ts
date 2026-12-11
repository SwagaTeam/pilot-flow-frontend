import { InjectionToken } from '@angular/core';

export interface AppConfig {
  apiBaseUrl: string;
  issuerUrl: string;
  clientId: string;
}

export const defaultConfig: AppConfig = {
  apiBaseUrl: '/api/v1',
  issuerUrl: '/auth/realms/pilot-flow',
  clientId: 'pilot-flow-api',
};

export const APP_CONFIG = new InjectionToken<AppConfig>('Pilot Flow configuration', {
  providedIn: 'root',
  factory: () => defaultConfig,
});
