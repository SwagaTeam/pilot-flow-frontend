import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TestBed } from '@angular/core/testing';
import { DecimalInput } from './decimal-input';

@Component({
  imports: [FormsModule, DecimalInput],
  template: `<input
    inputmode="decimal"
    [(ngModel)]="value"
    pattern="(0|[1-9][0-9]{0,17})(\\.[0-9]{1,6})?"
  />`,
})
class DecimalExample {
  value: string | null = null;
}

describe('Numbers copied from Russian Excel', () => {
  it('passes every decimal digit to the model while accepting commas and grouping spaces', async () => {
    const fixture = TestBed.createComponent(DecimalExample);
    fixture.detectChanges();
    await fixture.whenStable();
    const input = fixture.nativeElement.querySelector('input') as HTMLInputElement;
    input.value = '999\u00a0999\u202f999\u00a0999\u00a0999\u00a0999,123456';
    input.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    expect(fixture.componentInstance.value).toBe('999999999999999999.123456');
    expect(input.classList.contains('ng-valid')).toBe(true);
    input.value = '0';
    input.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    expect(fixture.componentInstance.value).toBe('0');
    input.value = '';
    input.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    expect(fixture.componentInstance.value).toBe('');
  });
});
