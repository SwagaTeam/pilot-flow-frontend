import { Pipe, PipeTransform } from '@angular/core';

export interface Choice {
  readonly value: unknown;
  readonly label: string;
}

/** Keep API codes and nullable boolean values separate from the labels shown to people. */
@Pipe({ name: 'choiceLabel' })
export class ChoiceLabel implements PipeTransform {
  transform(choices: readonly Choice[]): (value: unknown) => string {
    return (value) =>
      choices.find((choice) => choice.value === value)?.label ?? String(value ?? '');
  }
}
