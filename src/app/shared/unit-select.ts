import { Component, input, model, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TuiInput, TuiDataList } from '@taiga-ui/core';
import { TuiSelect, TuiChevron } from '@taiga-ui/kit';
import { ChoiceLabel } from './choice-label';

export const productionUnits = [
  { code: 'piece', label: 'Штуки' },
  { code: 'ton', label: 'Тонны' },
  { code: 'kg', label: 'Килограммы' },
  { code: 'm2', label: 'Квадратные метры' },
];

@Component({
  selector: 'pf-unit-select',
  imports: [FormsModule, TuiInput, TuiDataList, TuiSelect, TuiChevron, ChoiceLabel],
  template: `<label
      >{{ label() }}
      <tui-textfield
        tuiChevron
        tuiTextfieldSize="m"
        [tuiTextfieldCleaner]="false"
        [stringify]="choices | choiceLabel"
      >
        <input
          tuiSelect
          placeholder="Выберите единицу"
          [disabled]="disabled()"
          [ngModel]="custom() || unknownUnit() ? 'custom' : value()"
          (ngModelChange)="select($event)"
          [ngModelOptions]="{ standalone: true }"
        />
        <tui-data-list *tuiDropdown>
          @for (choice of choices; track $index) {
            <button tuiOption type="button" [value]="choice.value">{{ choice.label }}</button>
          }
        </tui-data-list>
      </tui-textfield>
    </label>
    @if (custom() || unknownUnit()) {
      <label class="section"
        >Название другой единицы<tui-textfield tuiTextfieldSize="m" [tuiTextfieldCleaner]="false"
          ><input
            tuiInput
            [disabled]="disabled()"
            maxlength="30"
            [ngModel]="value()"
            (ngModelChange)="value.set($event || null)"
            [ngModelOptions]="{ standalone: true }"
            placeholder="Например: комплект" /></tui-textfield
      ></label>
    }`,
})
export class UnitSelect {
  readonly value = model<string | null>(null);
  readonly label = input('Единица измерения');
  readonly units = productionUnits;
  readonly disabled = input(false);
  readonly choices = [
    { value: null, label: 'Единица не указана' },
    ...productionUnits.map((unit) => ({ value: unit.code, label: unit.label })),
    { value: 'custom', label: 'Другая единица…' },
  ];
  readonly custom = signal(false);
  unknownUnit(): boolean {
    return !!this.value() && !this.units.some((unit) => unit.code === this.value());
  }
  select(value: string | null): void {
    this.custom.set(value === 'custom');
    this.value.set(value === 'custom' ? null : value);
  }
}
