import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const WALUTY = {
  a: [{ code: 'EUR', currency: 'euro', mid: 4.4032 }],
  b: [{ code: 'KWD', currency: 'dinar kuwejcki', mid: 12.6681 }],
};

/** Odpowiada jak NBP: lista walut z tabel A i B oraz jeden kurs na walutę. */
async function nbp(url: string): Promise<Response> {
  const tabela = url.match(/\/tables\/([ab])\//)?.[1] as 'a' | 'b' | undefined;
  if (tabela) return Response.json([{ table: tabela.toUpperCase(), no: '1', effectiveDate: '2026-11-10', rates: WALUTY[tabela] }]);
  const [, t, kod] = url.match(/\/rates\/([ab])\/([a-z]{3})\//) as unknown as [string, 'a' | 'b', string];
  const w = WALUTY[t].find((x) => x.code === kod.toUpperCase());
  if (!w) return new Response('404', { status: 404 });
  return Response.json({
    table: t.toUpperCase(), code: w.code, currency: w.currency,
    rates: [{ no: `45/${t.toUpperCase()}/NBP/2026`, effectiveDate: '2026-11-10', mid: w.mid }],
  });
}

let ramka: HTMLDivElement;
let korzen: Root;

beforeEach(async () => {
  localStorage.clear();
  vi.stubGlobal('fetch', vi.fn(nbp));
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  Element.prototype.scrollIntoView = () => {};
  ramka = document.body.appendChild(document.createElement('div'));
  korzen = createRoot(ramka);
  await act(async () => korzen.render(<App />));
});

afterEach(() => {
  act(() => korzen.unmount());
  ramka.remove();
  vi.unstubAllGlobals();
});

const pole = () => ramka.querySelector<HTMLInputElement>('input[inputmode="decimal"]')!;
const przycisk = () => ramka.querySelector<HTMLButtonElement>('.kol-formularz button.primary')!;
const komunikat = () => ramka.querySelector('.kol-formularz [role="alert"]')?.textContent ?? null;

function wpisz(tekst: string) {
  act(() => pole().focus());
  act(() => {
    // React podmienia setter `value`, więc zmianę widzi tylko przez natywny.
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(pole(), tekst);
    pole().dispatchEvent(new Event('input', { bubbles: true }));
  });
  act(() => pole().blur());
}

function wybierz(kod: string) {
  act(() => ramka.querySelector<HTMLButtonElement>('.combo__pole')!.click());
  const opcja = [...ramka.querySelectorAll<HTMLElement>('[role="option"]')].find((o) => o.textContent!.startsWith(kod))!;
  act(() => opcja.click());
}

describe('kwota a zmiana waluty', () => {
  it('KWD → EUR przy 10,005: komunikat i blokada, wpis bez zmian', () => {
    wybierz('KWD');
    wpisz('10,005');
    expect(komunikat()).toBeNull();
    expect(przycisk().disabled).toBe(false);

    wybierz('EUR');
    expect(komunikat()).toContain('więcej niż dwa miejsca po przecinku');
    expect(przycisk().disabled).toBe(true);
    expect(pole().value).toBe('10,005');
  });

  it('powrót EUR → KWD odblokowuje przeliczenie tej samej kwoty', () => {
    wpisz('10,005');
    expect(przycisk().disabled).toBe(true);
    wybierz('KWD');
    expect(komunikat()).toBeNull();
    expect(przycisk().disabled).toBe(false);
    expect(pole().value).toBe('10,005');
  });

  it('kwota, która mieści się w nowej walucie, tylko zmienia zapis', () => {
    wybierz('KWD');
    wpisz('10');
    expect(pole().value).toBe('10,000');
    wybierz('EUR');
    expect(komunikat()).toBeNull();
    expect(przycisk().disabled).toBe(false);
    expect(pole().value).toBe('10,00');
  });

  it('dla KWD komunikat mówi o trzech miejscach', () => {
    wybierz('KWD');
    wpisz('10,0055');
    expect(komunikat()).toContain('więcej niż trzy miejsca po przecinku');
    expect(przycisk().disabled).toBe(true);
  });
});

describe('KWD na ekranie', () => {
  it('wynik, historia i wydruk pokazują trzy miejsca', async () => {
    wybierz('KWD');
    wpisz('10,005');
    await act(async () => przycisk().click());
    const wynik = ramka.querySelector('.kol-wynik')!.textContent!;
    expect(wynik).toContain('za 10,005 KWD');
    expect(wynik).toContain('jako równowartość 10,005 KWD');

    act(() => ramka.querySelector<HTMLButtonElement>('.pasek button:nth-child(2)')!.click());
    expect(ramka.querySelector('table.historia tbody')!.textContent).toContain('10,005 KWD');
    const druk = [...document.querySelectorAll('.druk__tabela tbody tr')].map((w) => w.textContent);
    expect(druk[0]).toContain('10,005KWD');
    expect(druk[1]).toContain('KWD110,005126,74');
  });
});
