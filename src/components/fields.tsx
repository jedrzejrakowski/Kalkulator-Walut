import { useEffect, useState, type ReactNode } from 'react';
import { formatAmount, parseAmount, zaDuzoMiejsc } from '../domain/money';

interface NumberFieldProps {
  label: string;
  value: number;
  onChange: (value: number) => void;
  suffix?: string;
  hint?: ReactNode;
}

/** Pole kwotowe przyjmujące zapis polski i angielski; patrz parseAmount. */
export function NumberField({ label, value, onChange, suffix, hint }: NumberFieldProps) {
  const [text, setText] = useState(() => (value === 0 ? '' : formatAmount(value)));
  const [focused, setFocused] = useState(false);
  const zaDokladna = zaDuzoMiejsc(text);

  // Kwoty odrzuconej nie przepisujemy: użytkownik ma widzieć, co poprawić.
  useEffect(() => {
    if (!focused && !zaDokladna) setText(value === 0 ? '' : formatAmount(value));
  }, [value, focused, zaDokladna]);

  return (
    <label className="field">
      <span className="field-label">{label}</span>
      <span className={suffix ? 'input-suffix' : undefined}>
        <input
          type="text"
          inputMode="decimal"
          value={text}
          placeholder="0,00"
          onFocus={() => setFocused(true)}
          aria-invalid={zaDokladna || undefined}
          onBlur={() => setFocused(false)}
          onChange={(event) => {
            setText(event.target.value);
            onChange(parseAmount(event.target.value));
          }}
        />
        {suffix ? <span>{suffix}</span> : null}
      </span>
      {zaDokladna ? (
        <span className="field-blad" role="alert">
          Kwota ma więcej niż dwa miejsca po przecinku. Popraw ją, na przykład na 1234,56 —
          kalkulator niczego nie zaokrągla za Ciebie.
        </span>
      ) : null}
      {hint ? <span className="field-hint">{hint}</span> : null}
    </label>
  );
}

