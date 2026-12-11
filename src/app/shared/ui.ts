import { RouterLink } from '@angular/router';
import { Component, input } from '@angular/core';
import { Issue } from '../core/models';

@Component({
  selector: 'pf-issues',
  imports: [RouterLink],
  template: `@for (issue of issues(); track $index) {
    <div
      class="callout"
      [class.warning]="issue.severity === 'warning'"
      [class.danger]="issue.severity === 'error'"
    >
      <strong>{{ issue.message }}</strong>
      @if (issue.suggestion) {
        <p>{{ issue.suggestion }}</p>
      }
      @if (target(issue); as target) {
        <a [routerLink]="target">Перейти к данным →</a>
      }
    </div>
  }`,
})
export class Issues {
  readonly issues = input<Issue[]>([]);
  target(issue: Issue): string | null {
    const id = issue.entityId;
    if (issue.path.startsWith('/metrics')) return id ? `/metrics/${id}` : '/comparison';
    if (issue.path.startsWith('/products')) return id ? `/products/${id}` : '/products';
    if (issue.path.startsWith('/families')) return id ? `/families/${id}` : '/families';
    if (issue.path.startsWith('/selection')) return '/selection';
    if (issue.path.startsWith('/protocol')) return '/protocol';
    if (issue.path.startsWith('/data')) return '/preparation';
    return null;
  }
}

@Component({
  selector: 'pf-page-heading',
  template: `<div class="page-heading">
    <h1>{{ title() }}</h1>
    <p>{{ subtitle() }}</p>
  </div>`,
})
export class PageHeading {
  readonly title = input.required<string>();
  readonly subtitle = input('');
}
