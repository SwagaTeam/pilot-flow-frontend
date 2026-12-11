import { TuiNotification, TuiButton, TuiIcon } from '@taiga-ui/core';
import { TuiButtonLoading } from '@taiga-ui/kit';
import { Component, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { AuthSession } from '../core/session';

@Component({
  selector: 'pf-login',
  imports: [TuiNotification, TuiButton, TuiIcon, TuiButtonLoading],
  templateUrl: './login.html',
})
export class LoginPage {
  readonly session = inject(AuthSession);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  readonly busy = signal(false);
  readonly error = signal('');
  constructor() {
    if (this.session.authenticated()) {
      void this.router.navigateByUrl(this.session.returnUrl(), { replaceUrl: true });
    }
  }
  async login(): Promise<void> {
    this.busy.set(true);
    this.error.set('');
    try {
      await this.session.login(this.route.snapshot.queryParamMap.get('returnUrl'));
    } catch {
      this.error.set(
        'Не удалось открыть страницу входа. Проверьте подключение и повторите попытку.',
      );
      this.busy.set(false);
    }
  }
}
