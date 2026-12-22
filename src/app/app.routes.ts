import { Router, Routes } from '@angular/router';
import type { ScoringAdminPage } from './pages/scoring-admin';
import { inject } from '@angular/core';
import { toObservable } from '@angular/core/rxjs-interop';
import { filter, map, take } from 'rxjs';
import { AnalysisStore } from './core/store';
import { AuthSession, safeReturnUrl } from './core/session';
import { UnsavedChanges } from './core/unsaved-changes';

const confirmUnsavedChanges = () =>
  !inject(AnalysisStore).saving() && inject(UnsavedChanges).confirmNavigation();
const requireSession = async (_route: unknown, state: { url: string }) => {
  const session = inject(AuthSession);
  const router = inject(Router);
  await session.initialize();
  return (
    session.authenticated() ||
    router.createUrlTree(['/login'], { queryParams: { returnUrl: safeReturnUrl(state.url) } })
  );
};

// A fresh sign-in can return to the form before the saved analysis has finished loading.
const requireAnalysis = () => {
  const store = inject(AnalysisStore);
  const router = inject(Router);
  const destination = () => !!store.version() || router.createUrlTree(['/connection']);
  if (!store.busy()) return destination();

  return toObservable(store.busy).pipe(
    filter((busy) => !busy),
    take(1),
    map(destination),
  );
};

const requireScoringAdmin = async () => {
  const session = inject(AuthSession);
  const router = inject(Router);
  await session.initialize();
  return session.canEditScoring() || router.createUrlTree(['/connection']);
};

const pages: Routes = [
  { path: 'login', loadComponent: () => import('./pages/login').then((m) => m.LoginPage) },
  { path: 'login/callback', loadComponent: () => import('./pages/login').then((m) => m.LoginPage) },
  { path: '', pathMatch: 'full', redirectTo: 'connection' },
  {
    path: 'preparation',
    canActivate: [requireAnalysis],
    loadComponent: () => import('./pages/preparation').then((m) => m.PreparationPage),
  },
  { path: 'products', loadComponent: () => import('./pages/products').then((m) => m.ProductsPage) },
  {
    path: 'products/:id',
    loadComponent: () => import('./pages/product-editor').then((m) => m.ProductEditorPage),
  },
  { path: 'routes', loadComponent: () => import('./pages/routes-page').then((m) => m.RoutesPage) },
  {
    path: 'routes/:id',
    loadComponent: () => import('./pages/routes-page').then((m) => m.RoutesPage),
  },
  { path: 'families', loadComponent: () => import('./pages/families').then((m) => m.FamiliesPage) },
  {
    path: 'families/:id',
    loadComponent: () => import('./pages/families').then((m) => m.FamiliesPage),
  },
  {
    path: 'assignments/:id',
    loadComponent: () => import('./pages/assignment').then((m) => m.AssignmentPage),
  },
  {
    path: 'admission',
    data: { kind: 'admission' },
    loadComponent: () => import('./pages/evaluation').then((m) => m.EvaluationPage),
  },
  {
    path: 'comparison',
    data: { kind: 'comparison' },
    loadComponent: () => import('./pages/evaluation').then((m) => m.EvaluationPage),
  },
  {
    path: 'validation',
    data: { kind: 'validation' },
    loadComponent: () => import('./pages/evaluation').then((m) => m.EvaluationPage),
  },
  {
    path: 'metrics/:id',
    loadComponent: () => import('./pages/metrics').then((m) => m.MetricsPage),
  },
  {
    path: 'selection',
    loadComponent: () => import('./pages/selection').then((m) => m.SelectionPage),
  },
  {
    path: 'documents',
    loadComponent: () => import('./pages/documents').then((m) => m.DocumentsPage),
  },
  { path: 'protocol', loadComponent: () => import('./pages/protocol').then((m) => m.ProtocolPage) },
  { path: 'matrix/:kind', loadComponent: () => import('./pages/matrix').then((m) => m.MatrixPage) },
  {
    path: 'connection',
    loadComponent: () => import('./pages/connection').then((m) => m.ConnectionPage),
  },
  {
    path: 'operations',
    loadComponent: () => import('./pages/operations').then((m) => m.OperationsPage),
  },
  {
    path: 'operations/:id',
    loadComponent: () => import('./pages/operations').then((m) => m.OperationsPage),
  },
  { path: 'admin', pathMatch: 'full', redirectTo: 'admin/scoring' },
  {
    path: 'admin/scoring',
    canActivate: [requireScoringAdmin],
    canDeactivate: [(page: ScoringAdminPage) => !page.publishing() && confirmUnsavedChanges()],
    loadComponent: () => import('./pages/scoring-admin').then((m) => m.ScoringAdminPage),
  },
  { path: 'rules', loadComponent: () => import('./pages/rules').then((m) => m.RulesPage) },
  { path: '**', redirectTo: 'preparation' },
];

export const routes: Routes = pages.map((page) =>
  page.loadComponent && !page.path?.startsWith('login')
    ? {
        ...page,
        canActivate: [requireSession, ...(page.canActivate ?? [])],
        canDeactivate: page.canDeactivate ?? [confirmUnsavedChanges],
      }
    : page,
);
