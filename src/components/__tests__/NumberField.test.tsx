import { act, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { parseAmount } from '../../domain/money';
import { NumberField } from '../fields';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let ramka: HTMLDivElement;
let korzen: Root;
let kwota: number;

function Formularz() {
  const [wpis, setWpis] = useState('');
  kwota = parseAmount(wpis, 'EUR');
  return <NumberField label="Kwota" value={wpis} onChange={setWpis} waluta="EUR" />;
}

/** Wpisuje kwotę i wychodzi z pola — wtedy pole przepisuje ją na zapis polski. */
function wpisz(tekst: string) {
  const pole = ramka.querySelector('input')!;
  act(() => pole.focus());
  act(() => {
    // React podmienia setter `value`, więc zmianę widzi tylko przez natywny.
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(pole, tekst);
    pole.dispatchEvent(new Event('input', { bubbles: true }));
  });
  act(() => pole.blur());
  return { pole, komunikat: ramka.querySelector('[role="alert"]')?.textContent ?? null };
}

beforeEach(() => {
  ramka = document.body.appendChild(document.createElement('div'));
  korzen = createRoot(ramka);
  act(() => korzen.render(<Formularz />));
});

afterEach(() => {
  act(() => korzen.unmount());
  ramka.remove();
});

describe('kwota z więcej niż dwoma miejscami po przecinku', () => {
  it.each(['10,005', '10,000', '1234.567', '0.005', '1.2345', '1,234.56'])(
    '%s: komunikat, nic do przeliczenia, wpis bez zmian',
    (tekst) => {
      const { pole, komunikat } = wpisz(tekst);
      expect(komunikat).toContain('więcej niż dwa miejsca po przecinku');
      expect(pole.getAttribute('aria-invalid')).toBe('true');
      expect(pole.value).toBe(tekst);
      expect(kwota).toBe(0);
    },
  );

  it('po poprawieniu kwoty komunikat znika', () => {
    wpisz('10,005');
    const { pole, komunikat } = wpisz('10,01');
    expect(komunikat).toBeNull();
    expect(pole.value).toBe('10,01');
    expect(kwota).toBe(10.01);
  });
});

describe('poprawne kwoty liczą się jak dotąd', () => {
  it.each([
    ['1234,56', 1234.56], ['1234.56', 1234.56], ['80775.00', 80775], ['1.234', 1234],
    ['1.234,56', 1234.56], ['1 234 567,8', 1234567.8], ['1.234.567', 1234567], ['62', 62],
    [',5', 0.5], ['.5', 0.5], ['', 0], ['abc', 0], ['-5', 0],
  ])('%s', (tekst, wartosc) => {
    expect(parseAmount(tekst)).toBe(wartosc);
    expect(wpisz(tekst).komunikat).toBeNull();
  });
});
