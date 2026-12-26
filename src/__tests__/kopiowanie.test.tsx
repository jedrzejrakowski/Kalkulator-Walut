import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EkranHistorii } from '../components/EkranHistorii';
import { ResultPanel } from '../components/ResultPanel';
import { zloz } from '../domain/convert';
import type { Kurs } from '../domain/types';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const eur: Kurs = { kod: 'EUR', nazwa: 'euro', tabela: 'A', numerTabeli: '219/A/NBP/2026', kurs: 4.3895, dataTabeli: '2026-11-10' };
const vnd: Kurs = { kod: 'VND', nazwa: 'dong', tabela: 'B', numerTabeli: '045/B/NBP/2026', kurs: 0.00015248, dataTabeli: '2026-11-10' };
const naVnd = zloz(1234.56, '2026-11-12', eur, vnd);
const naZlote = zloz(1234.56, '2026-11-12', eur);

const schowek = vi.fn<(tekst: string) => Promise<void>>();
let ramka: HTMLDivElement;
let korzen: Root;

beforeEach(() => {
  vi.useFakeTimers();
  schowek.mockReset().mockResolvedValue();
  vi.stubGlobal('navigator', { clipboard: { writeText: schowek } });
  ramka = document.body.appendChild(document.createElement('div'));
  korzen = createRoot(ramka);
});

afterEach(() => {
  act(() => korzen.unmount());
  ramka.remove();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const przyciski = () => [...ramka.querySelectorAll('button')];
const kopiuj = () => przyciski().find((b) => /^(Kopiuj opis|Skopiowano)$/.test(b.textContent!))!;
const kliknij = () => act(async () => kopiuj().click());
const uplyw = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });
const alert = () => ramka.querySelector('[role="alert"]')?.textContent ?? null;

const panel = (wynik = naVnd, nieaktualny = false) => act(() => korzen.render(<ResultPanel wynik={wynik} nieaktualny={nieaktualny} />));
const historia = () => act(() => korzen.render(
  <EkranHistorii historia={[{ id: 1, przeliczenie: naVnd }]} onUsun={() => {}} onWyczysc={() => {}} onPowrot={() => {}} />,
));

describe('„Kopiuj opis” przy wyniku', () => {
  it('kopiuje dokładnie to samo co historia', async () => {
    historia();
    await kliknij();
    panel();
    await kliknij();
    expect(schowek).toHaveBeenCalledTimes(2);
    expect(schowek.mock.calls[1]).toEqual(schowek.mock.calls[0]);
    expect(schowek.mock.calls[1]![0]).toContain('1234,56 EUR po kursie 4,3895 zł');
  });

  it('przy nieaktualnym wyniku jest zablokowany', () => {
    panel(naVnd, true);
    expect(kopiuj().disabled).toBe(true);
    panel(naVnd, false);
    expect(kopiuj().disabled).toBe(false);
  });
});

describe.each([['wynik', panel], ['historia', historia]])('potwierdzenie i odmowa: %s', (_gdzie, pokaz) => {
  it('na chwilę pokazuje „Skopiowano”', async () => {
    pokaz();
    await kliknij();
    expect(kopiuj().textContent).toBe('Skopiowano');
    expect(alert()).toBeNull();
    await uplyw(2500);
    expect(kopiuj().textContent).toBe('Kopiuj opis');
  });

  it.each([
    ['odmowa przeglądarki', () => schowek.mockRejectedValue(new DOMException('denied', 'NotAllowedError'))],
    ['brak schowka', () => vi.stubGlobal('navigator', {})],
  ])('%s: krótki komunikat, który potem znika', async (_powod, zepsuj) => {
    zepsuj();
    pokaz();
    await kliknij();
    expect(alert()).toBe('Nie udało się skopiować.');
    expect(kopiuj().textContent).toBe('Kopiuj opis');
    await uplyw(10_000);
    expect(alert()).toBeNull();
  });
});

describe('kwota do ksiąg w zielonym polu', () => {
  const linia = () => ramka.querySelector('.big-result')!.children[1]!.textContent!.replace(/\s/g, ' ');

  it('jest drugą linią przy przeliczeniu na inną walutę', () => {
    panel(naVnd);
    expect(linia()).toBe('5419,10 zł do ksiąg');
  });

  it('nie pojawia się przy przeliczeniu na złote', () => {
    panel(naZlote);
    expect(ramka.querySelector('.big-result')!.textContent).not.toContain('do ksiąg');
  });
});
