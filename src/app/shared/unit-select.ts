import { Component, input, model, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

export const productionUnits = [
  { code: 'piece', label: 'Штуки' },
  { code: 'ton', label: 'Тонны' },
  { code: 'kg', label: 'Килограммы' },
  { code: 'm2', label: 'Квадратные метры' },
];

@Component({
  selector: 'pf-unit-select',
  imports: [FormsModule],
  template: `<label
      >{{ label() }}
      <select
        [ngModel]="custom() || unknownUnit() ? 'custom' : value()"
        (ngModelChange)="select($event)"
        [ngModelOptions]="{ standalone: true }"
      >
        <option [ngValue]="null">Выберите единицу</option>
        @for (unit of units; track unit.code) {
          <option [value]="unit.code">{{ unit.label }}</option>
        }
        <option value="custom">Другая единица…</option>
      </select>
    </label>
    @if (custom() || unknownUnit()) {
      <label class="section"
        >Название другой единицы<input
          maxlength="30"
          [ngModel]="value()"
          (ngModelChange)="value.set($event || null)"
          [ngModelOptions]="{ standalone: true }"
          placeholder="Например: комплект"
      /></label>
    }`,
})
export class UnitSelect {
  readonly value = model<string | null>(null);
  readonly label = input('Единица измерения');
  readonly units = productionUnits;
  readonly custom = signal(false);
  unknownUnit(): boolean {
    return !!this.value() && !this.units.some((unit) => unit.code === this.value());
  }
  select(value: string | null): void {
    this.custom.set(value === 'custom');
    this.value.set(value === 'custom' ? null : value);
  }
}
