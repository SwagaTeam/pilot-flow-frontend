import { Directive, ElementRef, forwardRef, inject } from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { formatDecimal } from './format';

export function normalizeDecimalInput(value: string): string {
  return value.replace(/[\s\u00a0\u202f]/g, '').replace(/,/g, '.');
}

/** Keeps all digits as strings; accepts the comma and grouping spaces familiar from Excel. */
@Directive({
  selector: 'input[inputmode="decimal"]',
  providers: [
    { provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => DecimalInput), multi: true },
  ],
  host: { '(input)': 'update($event)', '(blur)': 'touched()' },
})
export class DecimalInput implements ControlValueAccessor {
  private readonly element = inject<ElementRef<HTMLInputElement>>(ElementRef);
  private changed: (value: string) => void = () => {};
  touched: () => void = () => {};

  writeValue(value: string | null): void {
    this.element.nativeElement.value = value === null || value === '' ? '' : formatDecimal(value);
  }
  registerOnChange(change: (value: string) => void): void {
    this.changed = change;
  }
  registerOnTouched(touch: () => void): void {
    this.touched = touch;
  }
  setDisabledState(disabled: boolean): void {
    this.element.nativeElement.disabled = disabled;
  }

  update(event: Event): void {
    this.changed(normalizeDecimalInput((event.target as HTMLInputElement).value));
  }
}
