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

function ustaw(input: HTMLInputElement, tekst: string) {
  act(() => {
    // React podmienia setter `value`, więc zmianę widzi tylko przez natywny.
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, tekst);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

function wpisz(tekst: string) {
  act(() => pole().focus());
  ustaw(pole(), tekst);
  act(() => pole().blur());
}

/** Wybiera walutę źródłową, a z `ktore = 1` docelową. */
function wybierz(kod: string, ktore = 0) {
  act(() => ramka.querySelectorAll<HTMLButtonElement>('.combo__pole')[ktore]!.click());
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

describe('wynik po zmianie danych', () => {
  const UWAGA = 'Dane się zmieniły, przelicz ponownie';
  const data = () => ramka.querySelector<HTMLInputElement>('.pole-daty input')!;
  const przelicz = () => act(async () => przycisk().click());
  const zapisane = () => JSON.parse(localStorage.getItem('kalkulator-walut-historia') ?? '[]').length;
  /** Uwaga i wyszarzenie idą zawsze w parze, więc sprawdzamy je razem. */
  const nieaktualny = () => {
    const karta = ramka.querySelector('.kol-wynik > .card')!;
    const uwaga = karta.querySelector('[role="status"]')?.textContent ?? null;
    expect(karta.classList.contains('card--nieaktualna')).toBe(uwaga !== null);
    if (uwaga !== null) expect(uwaga).toBe(UWAGA);
    return uwaga !== null;
  };

  beforeEach(async () => {
    ustaw(data(), '2026-11-18');
    wpisz('10');
    await przelicz();
    expect(ramka.querySelector('.big-result')!.textContent).toContain('44,03');
    expect(nieaktualny()).toBe(false);
  });

  it.each<[string, () => void, () => void]>([
    ['kwota', () => wpisz('11'), () => wpisz('10')],
    ['kwota niepoprawna', () => wpisz('10,005'), () => wpisz('10')],
    ['kwota skasowana', () => wpisz(''), () => wpisz('10')],
    ['waluta', () => wybierz('KWD'), () => wybierz('EUR')],
    ['waluta docelowa', () => wybierz('KWD', 1), () => wybierz('PLN', 1)],
    ['data', () => ustaw(data(), '2026-11-17'), () => ustaw(data(), '2026-11-18')],
  ])('%s: zmiana wyszarza wynik, powrót przywraca', (_nazwa, zmien, przywroc) => {
    zmien();
    expect(nieaktualny()).toBe(true);
    // Stary wynik zostaje na ekranie, a historia bez nowych wpisów.
    expect(ramka.querySelector('.big-result')!.textContent).toContain('44,03');
    expect(zapisane()).toBe(1);
    przywroc();
    expect(nieaktualny()).toBe(false);
  });

  it('reaguje w trakcie pisania, zanim pole straci fokus', () => {
    ustaw(pole(), '100');
    expect(nieaktualny()).toBe(true);
  });

  it.each(['10', '10,00', '10.00', '10,0'])('zapis %s to ta sama kwota', (tekst) => {
    ustaw(pole(), tekst);
    expect(nieaktualny()).toBe(false);
    act(() => pole().focus());
    act(() => pole().blur());
    expect(nieaktualny()).toBe(false);
  });

  it('ponowne przeliczenie daje zwykły wynik', async () => {
    wpisz('20');
    expect(nieaktualny()).toBe(true);
    await przelicz();
    expect(nieaktualny()).toBe(false);
    expect(ramka.querySelector('.big-result')!.textContent).toContain('88,06');
    expect(zapisane()).toBe(2);
  });

  it('dane zmienione w trakcie pobierania kursu: nowy wynik od razu jest nieaktualny', async () => {
    wpisz('20');
    await act(async () => {
      przycisk().click();
      ustaw(pole(), '30');
    });
    expect(ramka.querySelector('.big-result')!.textContent).toContain('88,06');
    expect(nieaktualny()).toBe(true);
  });
});

describe('rytm tabeli B', () => {
  it('pod walutą i nad jej listą jest „zwykle w środy”, bo święto przesuwa tabelę', () => {
    wybierz('KWD');
    const waluta = () => ramka.querySelector('.kol-formularz .combo')!.parentElement!;
    expect(waluta().textContent).toContain('Kurs KWD pochodzi z tabeli B, ogłaszanej raz w tygodniu, zwykle w środy.');

    act(() => waluta().querySelector<HTMLButtonElement>('.combo__pole')!.click());
    const tabelaB = [...waluta().querySelectorAll<HTMLButtonElement>('.segmented button')].find((b) => b.textContent!.startsWith('Tabela B'))!;
    act(() => tabelaB.click());
    expect(waluta().textContent).toContain('ogłaszana raz w tygodniu, zwykle w środy');
    expect(tabelaB.title).toContain('zwykle w środy');
  });
});

describe('pokazywanie wyniku po przeliczeniu', () => {
  const przewin = vi.fn();
  let ograniczAnimacje: boolean;

  /** Wynik i błąd leżą na podanej wysokości; ekran w jsdom ma 768 px. */
  const ustawPolozenie = (top: number) =>
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, top, 300, 100));

  beforeEach(() => {
    przewin.mockClear();
    ograniczAnimacje = false;
    vi.stubGlobal('matchMedia', (pytanie: string) => ({
      matches: pytanie.includes('reduced-motion') && ograniczAnimacje, addEventListener() {}, removeEventListener() {},
    }));
    Element.prototype.scrollIntoView = function (this: Element, opcje) {
      if (this.classList.contains('kol-wynik')) przewin(opcje);
    };
    wpisz('10');
  });

  afterEach(() => vi.restoreAllMocks());

  it.each([['pod ekranem', 900], ['ucięty na dole', 700], ['nad ekranem', -50]])('%s: przewija', async (_opis, top) => {
    ustawPolozenie(top);
    await act(async () => przycisk().click());
    expect(przewin).toHaveBeenCalledExactlyOnceWith({ behavior: 'smooth', block: 'start' });
  });

  it('widoczny: nie przewija', async () => {
    ustawPolozenie(300);
    await act(async () => przycisk().click());
    expect(ramka.querySelector('.big-result')).not.toBeNull();
    expect(przewin).not.toHaveBeenCalled();
  });

  it('przy ograniczonych animacjach przeskakuje od razu', async () => {
    ograniczAnimacje = true;
    ustawPolozenie(900);
    await act(async () => przycisk().click());
    expect(przewin).toHaveBeenCalledExactlyOnceWith({ behavior: 'auto', block: 'start' });
  });

  it('błąd pobierania kursu też pokazuje', async () => {
    ustawPolozenie(900);
    vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new TypeError('failed to fetch'))));
    await act(async () => przycisk().click());
    expect(ramka.querySelector('.kol-wynik [role="alert"]')!.textContent).toContain('Brak połączenia');
    expect(przewin).toHaveBeenCalledOnce();
  });

  it('sama zmiana danych nie przewija', async () => {
    ustawPolozenie(300);
    await act(async () => przycisk().click());
    ustawPolozenie(900);
    wpisz('25');
    expect(przewin).not.toHaveBeenCalled();
  });
});
