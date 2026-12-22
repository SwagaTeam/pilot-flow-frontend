import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideTaiga } from '@taiga-ui/core';
import { Issue } from '../core/models';
import { AnalysisStore } from '../core/store';
import { Issues } from './ui';

describe('Validation guidance', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideTaiga({ mode: 'light', scrollbars: 'native' }),
        {
          provide: AnalysisStore,
          useValue: {
            familyName: (id: string) => 'Группа ' + id,
            productName: (id: string) => 'Изделие ' + id,
          },
        },
      ],
    });
  });

  function render(issues: Partial<Issue>[]): HTMLElement {
    const fixture = TestBed.createComponent(Issues);
    fixture.componentRef.setInput(
      'issues',
      issues.map((issue) => ({
        severity: 'error',
        entityId: null,
        message: 'Проверьте данные',
        suggestion: '',
        ...issue,
      })),
    );
    fixture.detectChanges();
    return fixture.nativeElement;
  }

  it('explains a repeated check once and links to every affected group', () => {
    const issue = { code: 'FAMILY_NOT_CONFIRMED', path: '/families' };
    const panel = render([
      { ...issue, entityId: 'a' },
      { ...issue, entityId: 'b' },
    ]);
    expect(panel.querySelectorAll('li')).toHaveLength(1);
    expect(panel.querySelector('[href="/families/a"]')?.textContent).toContain('Группа a');
    expect(panel.querySelector('[href="/families/b"]')?.textContent).toContain('Группа b');
  });

  it('links to the editor that can resolve each product issue', () => {
    const panel = render([
      { code: 'PRODUCT_NOT_ASSIGNED', path: '/products', entityId: 'a' },
      {
        code: 'FIELD_REQUIRED',
        path: '/products/route',
        entityId: 'a',
        suggestion: 'Укажите маршрут.',
      },
      { code: 'PRODUCT_FIELD_MISSING', path: '/products/salesVolume', entityId: 'a' },
    ]);
    expect(Array.from(panel.querySelectorAll('a'), (link) => link.getAttribute('href'))).toEqual([
      '/assignments/a',
      '/routes/a',
      '/products/a',
    ]);
    expect(panel.textContent).toContain('Объём продаж');
  });
});
