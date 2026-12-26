import type { ReactNode } from 'react';
import { formatAmount, miejscaWaluty, parseAmount, zaDuzoMiejsc } from '../domain/money';

interface NumberFieldProps {
  label: string;
  /** Tekst z pola; kwotę wylicza z niego i z waluty `parseAmount`. */
  value: string;
  onChange: (value: string) => void;
  /** Kod waluty: decyduje, ile miejsc po przecinku wolno wpisać. */
  waluta: string;
  hint?: ReactNode;
}

/** Pole kwotowe przyjmujące zapis polski i angielski; patrz parseAmount. */
export function NumberField({ label, value, onChange, waluta, hint }: NumberFieldProps) {
  const zaDokladna = zaDuzoMiejsc(value, waluta);
  const trzy = miejscaWaluty(waluta) === 3;

  return (
    <label className="field">
      <span className="field-label">{label}</span>
      <span className="input-suffix">
        <input
          type="text"
          inputMode="decimal"
          value={value}
          placeholder={formatAmount(0, waluta)}
          aria-invalid={zaDokladna || undefined}
          onBlur={() => {
            // Kwoty odrzuconej nie przepisujemy: użytkownik ma widzieć, co poprawić.
            if (zaDokladna) return;
            const kwota = parseAmount(value, waluta);
            onChange(kwota === 0 ? '' : formatAmount(kwota, waluta));
          }}
          onChange={(event) => onChange(event.target.value)}
        />
        <span>{waluta || '—'}</span>
      </span>
      {zaDokladna ? (
        <span className="field-blad" role="alert">
          Kwota ma więcej niż {trzy ? 'trzy' : 'dwa'} miejsca po przecinku. Popraw ją, na przykład
          na {trzy ? '1234,567' : '1234,56'} — kalkulator niczego nie zaokrągla za Ciebie.
        </span>
      ) : null}
      {hint ? <span className="field-hint">{hint}</span> : null}
    </label>
  );
}
