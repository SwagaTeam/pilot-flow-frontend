import {
  TuiButton,
  TuiNotification,
  TuiRoot,
  TuiIcon,
  TuiLoader,
  TuiDialogService,
} from '@taiga-ui/core';
import { TuiBadge, TuiTabs, TUI_CONFIRM } from '@taiga-ui/kit';
import { TuiAsideComponent, TuiAsideItemDirective } from '@taiga-ui/layout';
import {
  Component,
  DestroyRef,
  ElementRef,
  viewChild,
  HostListener,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { DatePipe } from '@angular/common';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AnalysisStore } from './core/store';
import { UnsavedChanges } from './core/unsaved-changes';
import { stepForUrl, workbookSteps } from './core/workflow';
import { Issues } from './shared/ui';

@Component({
  selector: 'pf-root',
  imports: [
    TuiButton,
    TuiNotification,
    TuiRoot,
    TuiIcon,
    TuiLoader,
    TuiBadge,
    TuiTabs,
    TuiAsideItemDirective,
    TuiAsideComponent,
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    DatePipe,
    Issues,
  ],
  templateUrl: './app.html',
})
export class App {
  readonly store = inject(AnalysisStore);
  readonly changes = inject(UnsavedChanges);
  readonly router = inject(Router);
  readonly url = signal(this.router.url);
  readonly isAdmin = computed(() => this.url().startsWith('/admin/'));
  readonly menuOpen = signal(false);
  readonly steps = workbookSteps;
  readonly session = this.store.api.session;
  private hadSession = false;
  readonly step = computed(() => stepForUrl(this.url()));
  private readonly dialogs = inject(TuiDialogService);
  private readonly destroyRef = inject(DestroyRef);
  readonly sectionIndex = computed(
    () => this.step()?.sections.findIndex((section) => this.activeSection(section.path)) ?? -1,
  );

  @HostListener('document:keydown.escape')
  closeMenu(): void {
    this.menuOpen.set(false);
  }

  private readonly errorPanel = viewChild<ElementRef<HTMLElement>>('errorPanel');

  constructor() {
    effect(() => {
      if (this.store.error()) this.errorPanel()?.nativeElement.focus();
    });
    this.router.events.pipe(takeUntilDestroyed()).subscribe((event) => {
      if (event instanceof NavigationEnd) {
        this.url.set(event.urlAfterRedirects);
        this.menuOpen.set(false);
        if (event.urlAfterRedirects.startsWith('/connection')) this.store.notice.set('');
      }
    });
    effect(() => {
      if (!this.changes.asking()) return;
      untracked(() =>
        this.dialogs
          .open<boolean>(TUI_CONFIRM, {
            label: 'На листе есть несохранённые изменения',
            size: 's',
            data: {
              content:
                'Останьтесь и сохраните данные. Если уйти сейчас, введённые изменения пропадут.',
              yes: 'Остаться на листе',
              no: 'Уйти без сохранения',
            },
          })
          .pipe(takeUntilDestroyed(this.destroyRef))
          .subscribe({
            next: (stay) => this.changes.choose(!stay),
            complete: () => {
              if (this.changes.asking()) this.changes.choose(false);
            },
          }),
      );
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
