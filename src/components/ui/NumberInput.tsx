import type { InputHTMLAttributes } from 'react';
import { typedNumberAt } from '../../utils/typedNumber';

interface NumberInputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'inputMode' | 'value' | 'onChange'> {
  value: string;
  onChange: (text: string) => void;
  /** Weight and height take a decimal point. Everything else is a whole number. */
  decimals?: boolean;
}

/** A field that only takes numbers, however they get in (typed, pasted, filled in). The cursor stays where it was. */
export function NumberInput({ value, onChange, decimals = false, className = 'field__input', ...rest }: NumberInputProps) {
  return (
    <input
      autoComplete="off"
      {...rest}
      className={className}
      type="text"
      inputMode={decimals ? 'decimal' : 'numeric'}
      value={value}
      onChange={(event) => {
        const input = event.currentTarget;
        const next = typedNumberAt(input.value, input.selectionStart ?? input.value.length, decimals);
        if (next.text !== input.value) {
          input.value = next.text;
          input.setSelectionRange(next.cursor, next.cursor);
        }
        onChange(next.text);
      }}
    />
  );
}
