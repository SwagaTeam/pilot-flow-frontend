import { InjectionToken, inject } from '@angular/core';
import Keycloak from 'keycloak-js';
import { APP_CONFIG } from './config';

export const IDENTITY_CLIENT = new InjectionToken<Keycloak>('Keycloak identity client', {
  providedIn: 'root',
  factory: () => {
    const config = inject(APP_CONFIG);
    // Discovery supplies the provider's canonical URLs, including behind a dev proxy.
    // Sending a login form to a different host would lose the provider's cookies.
    return new Keycloak({
      oidcProvider: new URL(config.issuerUrl, location.origin).href,
      clientId: config.clientId,
    });
  },
});
