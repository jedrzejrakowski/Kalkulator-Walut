import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App';
import { zloz } from '../domain/convert';
import { LIMIT, wczytaj, zapisz, type Wpis } from '../domain/historia';
import type { Kurs } from '../domain/types';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const eur: Kurs = { kod: 'EUR', nazwa: 'euro', tabela: 'A', numerTabeli: '219/A/NBP/2026', kurs: 4.3895, dataTabeli: '2026-11-10' };
/** Wpisy od najnowszego, każdy z inną kwotą i datą, żeby dało się je odróżnić. */
const wpisy = (ile: number): Wpis[] => Array.from({ length: ile }, (_, i) => ({
  id: ile - i, przeliczenie: zloz(ile - i, `2026-10-${String(((ile - i) % 28) + 1).padStart(2, '0')}`, eur),
}));

async function nbp(url: string): Promise<Response> {
  if (url.includes('/tables/a/')) return Response.json([{ table: 'A', no: '1', effectiveDate: '2026-11-10', rates: [{ code: 'EUR', currency: 'euro', mid: 4.3895 }] }]);
  if (!url.includes('/rates/a/eur/')) return new Response('404', { status: 404 });
  return Response.json({ table: 'A', code: 'EUR', currency: 'euro', rates: [{ no: '219/A/NBP/2026', effectiveDate: '2026-11-10', mid: 4.3895 }] });
}

let ramka: HTMLDivElement;
let korzen: Root;

const otworz = async () => {
  ramka = document.body.appendChild(document.createElement('div'));
  korzen = createRoot(ramka);
  await act(async () => korzen.render(<App />));
  ekran('Historia');
};
const zamknij = () => { act(() => korzen.unmount()); ramka.remove(); };
const przycisk = (tekst: string | RegExp, w: ParentNode = document) =>
  [...w.querySelectorAll('button')].find((b) => (typeof tekst === 'string' ? b.textContent === tekst : tekst.test(b.textContent!)));
const ekran = (nazwa: string) => act(() => przycisk(new RegExp(`^${nazwa}`), ramka.querySelector('.pasek')!)!.click());
const kwoty = () => [...ramka.querySelectorAll('table.historia tbody tr')].map((w) => Number(w.children[1]!.textContent!.replace(/ .*|,.*/, '')));
const usun = (kwota: number) => act(() => przycisk('Usuń', ramka.querySelectorAll('table.historia tbody tr')[kwoty().indexOf(kwota)]!)!.click());
const komunikat = () => ramka.querySelector('.cofnij')?.textContent ?? null;
const cofnij = () => act(() => przycisk('Cofnij')!.click());
const uplyw = (ms: number) => act(() => { vi.advanceTimersByTime(ms); });

async function przeliczNowe(kwota: string) {
  ekran('Przelicz');
  const pole = ramka.querySelector<HTMLInputElement>('input[inputmode="decimal"]')!;
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(pole, kwota);
    pole.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await act(async () => ramka.querySelector<HTMLButtonElement>('.kol-formularz button.primary')!.click());
  ekran('Historia');
}

beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] });
  vi.stubGlobal('fetch', vi.fn(nbp));
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  Element.prototype.scrollIntoView = () => {};
});

afterEach(() => {
  zamknij();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('cofnięcie usunięcia', () => {
  it.each([['pierwszy', 5], ['środkowy', 3], ['ostatni', 1]])('%s wpis wraca z tymi samymi danymi na to samo miejsce, także po odświeżeniu', async (_ktory, kwota) => {
    const przed = wpisy(5);
    zapisz(przed);
    await otworz();
    usun(kwota);
    expect(kwoty()).toEqual([5, 4, 3, 2, 1].filter((k) => k !== kwota));
    expect(komunikat()).toBe('Usunięto. Cofnij');
    cofnij();
    expect(kwoty()).toEqual([5, 4, 3, 2, 1]);
    expect(komunikat()).toBeNull();
    zamknij();
    await otworz();
    expect(kwoty()).toEqual([5, 4, 3, 2, 1]);
    expect(wczytaj()).toEqual(przed);
  });

  it('komunikat znika po ok. 8 sekundach, a wpis zostaje usunięty', async () => {
    zapisz(wpisy(3));
    await otworz();
    usun(2);
    uplyw(7500);
    expect(komunikat()).not.toBeNull();
    uplyw(1000);
    expect(komunikat()).toBeNull();
    expect(wczytaj().map((w) => w.id)).toEqual([3, 1]);
  });

  it('kolejne usunięcie zastępuje poprzednie i liczy czas od nowa', async () => {
    zapisz(wpisy(4));
    await otworz();
    usun(3);
    uplyw(5000);
    usun(2);
    uplyw(5000);
    expect(document.querySelectorAll('.cofnij')).toHaveLength(1);
    cofnij();
    expect(kwoty()).toEqual([4, 2, 1]);
  });

  it('podwójne kliknięcie usuwa jeden wpis, a nie także następny, który podjechał pod kursor', async () => {
    zapisz(wpisy(4));
    await otworz();
    usun(3);
    uplyw(150);
    usun(2);
    expect(kwoty()).toEqual([4, 2, 1]);
    cofnij();
    expect(kwoty()).toEqual([4, 3, 2, 1]);
  });

  it('zaraz po cofnięciu można usunąć znowu', async () => {
    zapisz(wpisy(3));
    await otworz();
    usun(3);
    cofnij();
    usun(2);
    expect(kwoty()).toEqual([3, 1]);
  });

  it('nie rusza przeliczeń dodanych w międzyczasie', async () => {
    zapisz(wpisy(3));
    await otworz();
    usun(3);
    await przeliczNowe('50');
    await przeliczNowe('60');
    expect(komunikat()).not.toBeNull();
    cofnij();
    expect(kwoty()).toEqual([60, 50, 3, 2, 1]);
    expect(wczytaj()).toHaveLength(5);
  });

  it('przy pełnej historii nowe wpisy też zostają', async () => {
    zapisz(wpisy(LIMIT));
    await otworz();
    usun(LIMIT);
    await przeliczNowe('999');
    cofnij();
    expect(kwoty().slice(0, 3)).toEqual([999, LIMIT, LIMIT - 1]);
    expect(wczytaj()).toHaveLength(LIMIT);
  });

  it('po wyczyszczeniu historii nie ma czego cofać', async () => {
    zapisz(wpisy(3));
    await otworz();
    usun(2);
    act(() => przycisk('Wyczyść historię')!.click());
    act(() => przycisk('Tak, wyczyść')!.click());
    expect(komunikat()).toBeNull();
    expect(wczytaj()).toEqual([]);
  });
});

describe('klawiatura', () => {
  it('po usunięciu fokus jest na „Cofnij”, a po cofnięciu wraca na wpis', async () => {
    zapisz(wpisy(3));
    await otworz();
    usun(2);
    expect(document.activeElement).toBe(przycisk('Cofnij'));
    cofnij();
    expect(document.activeElement).toBe(przycisk('Usuń', ramka.querySelectorAll('table.historia tbody tr')[1]!));
  });

  it('gdy komunikat zniknie, fokus zostaje w historii', async () => {
    zapisz(wpisy(3));
    await otworz();
    usun(2);
    uplyw(8500);
    expect(document.activeElement).toBe(ramka.querySelector('.kol-historia h2'));
  });

  it('zniknięcie komunikatu nie zabiera fokusu z innego miejsca', async () => {
    zapisz(wpisy(3));
    await otworz();
    usun(2);
    const pole = ramka.querySelector<HTMLInputElement>('.eksport__tytul input')!;
    act(() => pole.focus());
    uplyw(8500);
    expect(document.activeElement).toBe(pole);
  });
});
