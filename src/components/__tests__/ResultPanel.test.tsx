import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { zloz } from '../../domain/convert';
import type { Kurs } from '../../domain/types';
import { ResultPanel } from '../ResultPanel';

const eur: Kurs = {
  kod: 'EUR', nazwa: 'euro', tabela: 'A',
  numerTabeli: '223/A/NBP/2026', kurs: 4.4032, dataTabeli: '2026-11-17',
};
const vnd: Kurs = {
  kod: 'VND', nazwa: 'dong (Wietnam)', tabela: 'B',
  numerTabeli: '045/B/NBP/2026', kurs: 0.00015248, dataTabeli: '2026-11-10',
};

/** Teksty ostrzeżeń z karty wyniku, w kolejności na ekranie. */
function ostrzezenia(zrodlo: Kurs, cel: Kurs | null): string[] {
  const dom = document.createElement('div');
  dom.innerHTML = renderToStaticMarkup(<ResultPanel wynik={zloz(100, '2026-11-18', zrodlo, cel)} />);
  return [...dom.querySelectorAll('.warning')].map((p) => p.textContent!);
}

describe('jak to zaksięgować', () => {
  it('przy różnicach kursowych odróżnia wymianę waluty od pozostałych przypadków', () => {
    const dom = document.createElement('div');
    dom.innerHTML = renderToStaticMarkup(<ResultPanel wynik={zloz(100, '2026-11-18', eur)} />);
    const wskazowki = [...dom.querySelectorAll('ul.notes li')].map((li) => li.textContent);
    expect(wskazowki.at(-1)).toBe(
      'Różnice kursowe rozliczysz przy zapłacie: przy wymianie waluty według kursu faktycznie zastosowanego ' +
        'przez bank, w pozostałych przypadkach według kursu średniego NBP z ostatniego dnia roboczego ' +
        'poprzedzającego dzień zapłaty.',
    );
  });
});

describe('ostrzeżenie o starszej tabeli', () => {
  it('wskazuje walutę docelową, gdy tylko jej tabela jest starsza', () => {
    const [uwaga, ...reszta] = ostrzezenia(eur, vnd);
    expect(reszta).toEqual([]);
    expect(uwaga).toContain('VND');
    expect(uwaga).toContain('10.11.2026');
    expect(uwaga).not.toContain('EUR');
    expect(uwaga).not.toContain('nie ogłosił');
  });

  it('wskazuje walutę źródłową, gdy tylko jej tabela jest starsza', () => {
    const [uwaga, ...reszta] = ostrzezenia(vnd, eur);
    expect(reszta).toEqual([]);
    expect(uwaga).toContain('VND');
    expect(uwaga).toContain('10.11.2026');
    expect(uwaga).not.toContain('EUR');
  });

  it('opisuje każdą walutę osobno, gdy obie tabele są starsze', () => {
    const uwagi = ostrzezenia({ ...eur, dataTabeli: '2026-11-16' }, vnd);
    expect(uwagi).toHaveLength(2);
    expect(uwagi[0]).toContain('EUR z 16.11.2026');
    expect(uwagi[1]).toContain('VND');
  });

  it('po święcie milczy, bo kurs jest z wymaganego dnia', () => {
    const poSwiecie = zloz(100, '2026-11-12', { ...eur, dataTabeli: '2026-11-10' });
    expect(poSwiecie.dataWymagana).toBe('2026-11-10');
    expect(renderToStaticMarkup(<ResultPanel wynik={poSwiecie} />)).not.toContain('class="warning"');
  });

  it('braku tabeli A w dzień roboczy nie tłumaczy świętem', () => {
    const [uwaga] = ostrzezenia({ ...eur, dataTabeli: '2026-11-16' }, null);
    expect(uwaga).toContain('W dniu 17.11.2026 NBP nie ogłosił tabeli A');
    expect(uwaga).not.toContain('prawdopodobnie');
  });

  it('milczy, gdy obie tabele są z wymaganego dnia', () => {
    expect(ostrzezenia(eur, null)).toEqual([]);
  });
});
