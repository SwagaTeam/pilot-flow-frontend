import {
  Component,
  ElementRef,
  HostListener,
  afterRenderEffect,
  computed,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { DatePipe } from '@angular/common';
import { NavigationEnd, Router, RouterLink, RouterOutlet } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AnalysisStore } from './core/store';
import { UnsavedChanges } from './core/unsaved-changes';
import { stepForUrl, workbookSteps } from './core/workflow';
import { Issues } from './shared/ui';

@Component({
  selector: 'pf-root',
  imports: [RouterOutlet, RouterLink, DatePipe, Issues],
  templateUrl: './app.html',
})
export class App {
  readonly store = inject(AnalysisStore);
  readonly changes = inject(UnsavedChanges);
  readonly router = inject(Router);
  readonly url = signal(location.pathname);
  readonly menuOpen = signal(false);
  readonly steps = workbookSteps;
  readonly session = this.store.api.session;
  private hadSession = false;
  readonly step = computed(() => stepForUrl(this.url()));
  private readonly leaveDialog = viewChild<ElementRef<HTMLDialogElement>>('leaveDialog');

  constructor() {
    this.router.events.pipe(takeUntilDestroyed()).subscribe((event) => {
      if (event instanceof NavigationEnd) {
        this.url.set(event.urlAfterRedirects);
        this.menuOpen.set(false);
        if (event.urlAfterRedirects.startsWith('/connection')) this.store.notice.set('');
      }
    });
    afterRenderEffect(() => {
      const dialog = this.leaveDialog()?.nativeElement;
      if (this.changes.asking() && dialog && !dialog.open) dialog.showModal();
      if (!this.changes.asking() && dialog?.open) dialog.close();
    });
    effect(() => {
      const authenticated = this.session.authenticated();
      if (this.hadSession && !authenticated && !this.url().startsWith('/login')) {
        void this.router.navigate(['/login'], { queryParams: { returnUrl: this.url() } });
      }
      this.hadSession = authenticated;
    });
    void this.session.initialize().then(() => this.store.restore());
  }

  @HostListener('window:beforeunload', ['$event'])
  beforeUnload(event: BeforeUnloadEvent): void {
    if (this.changes.dirty()) event.preventDefault();
  }

  async reloadSaved(): Promise<void> {
    if (!(await this.changes.confirmNavigation())) return;
    await this.store.open();
    if (this.store.error()) return;
    // Recreate the form with the fresh record and ETag, after the user discards local edits.
    this.changes.reloadingEditor = true;
    try {
      await this.router.navigateByUrl(this.router.url, { onSameUrlNavigation: 'reload' });
    } finally {
      this.changes.reloadingEditor = false;
    }
  }

  activeSection(path: string): boolean {
    const current = this.url();
    return (
      current.startsWith(path) ||
      (path === '/families' && current.startsWith('/assignments')) ||
      (path === '/comparison' && current.startsWith('/metrics'))
    );
  }

  stepStatus(number: number): string {
    if (!this.store.version()) return '';
    switch (number) {
      case 1:
        return this.store.version()?.data.enterpriseName ? 'Предприятие указано' : 'Начните здесь';
      case 2:
        return `Позиций продукции: ${this.store.products().length}`;
      case 3:
        return `Групп продукции: ${this.store.families().length}`;
      case 4:
        return this.store.evaluation()?.canRecommend
          ? 'Баллы рассчитаны'
          : 'Есть незаполненные данные';
      case 5:
        return this.store.selection() ? 'Поток выбран' : 'Поток ещё не выбран';
      case 6:
        return this.store.version()?.state === 'fixed'
          ? 'Решение сохранено'
          : 'Подготовка документов';
      default:
        return '';
    }
  }
}
