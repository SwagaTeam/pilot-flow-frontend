import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideTaiga } from '@taiga-ui/core';
import { emptyAnalysis } from '../core/model-defaults';
import { AnalysisStore } from '../core/store';
import { PreparationPage } from './preparation';

describe('Participants in the pilot selection', () => {
  function render(state: 'draft' | 'fixed') {
    const data = emptyAnalysis();
    data.participants.push({
      fullName: 'Анна Орлова',
      position: 'Директор',
      role: 'decisionMaker',
    });
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideTaiga({ mode: 'light', scrollbars: 'native' }),
        {
          provide: AnalysisStore,
          useValue: {
            version: signal({ state, data }),
            writable: signal(state === 'draft'),
            etag: signal('test'),
            notice: signal(''),
            saving: signal(false),
          },
        },
      ],
    });
    const fixture = TestBed.createComponent(PreparationPage);
    fixture.detectChanges();
    const host: HTMLElement = fixture.nativeElement;
    host.querySelector('details.help-details')!.setAttribute('open', '');
    return { fixture, section: host.querySelector<HTMLElement>('.participants')! };
  }

  it('keeps the correct fields and focus when an earlier participant is removed', async () => {
    const { fixture, section } = render('draft');
    await fixture.whenStable();
    const add = section.querySelector<HTMLButtonElement>('.participants-heading button')!;
    add.click();
    await fixture.whenStable();
    const name = section.querySelector<HTMLInputElement>('[aria-label="ФИО участника 2"]')!;
    expect(document.activeElement).toBe(name);
    name.value = 'Иван Котов';
    name.dispatchEvent(new Event('input', { bubbles: true }));
    const position = section.querySelector<HTMLInputElement>(
      '[aria-label="Должность участника 2"]',
    )!;
    position.value = 'Инженер';
    position.dispatchEvent(new Event('input', { bubbles: true }));
    section.querySelector<HTMLButtonElement>('.participant-action button')!.click();
    await fixture.whenStable();
    expect(fixture.componentInstance.draft.participants).toEqual([
      { fullName: 'Иван Котов', position: 'Инженер', role: 'specialist' },
    ]);
    expect(section.querySelector('[aria-label="ФИО участника 1"]')).toBe(name);
    section.querySelector<HTMLButtonElement>('.participant-action button')!.click();
    await fixture.whenStable();
    expect(section.querySelector('table')).toBeNull();
    expect(document.activeElement).toBe(add);
  });

  it('keeps approved participants visible without add or remove actions', async () => {
    const { fixture, section } = render('fixed');
    await fixture.whenStable();
    expect(section.querySelectorAll('tbody tr')).toHaveLength(1);
    expect(section.querySelector<HTMLInputElement>('[aria-label="ФИО участника 1"]')?.value).toBe(
      'Анна Орлова',
    );
    expect(section.querySelector('.participants-heading button, .participant-action')).toBeNull();
  });
});
