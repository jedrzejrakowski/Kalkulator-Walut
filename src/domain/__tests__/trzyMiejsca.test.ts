import { describe, expect, it } from 'vitest';
import { zloz } from '../convert';
import { opisDoSchowka, type Wpis } from '../historia';
import { formatAmount, parseAmount, zaDuzoMiejsc } from '../money';
import type { Kurs } from '../types';
import { plikXlsx } from '../xlsx';
import { zestawienie } from '../zestawienie';

const TRZY = ['BHD', 'IQD', 'JOD', 'KWD', 'LYD', 'OMR', 'TND'];

const kwd: Kurs = {
  kod: 'KWD', nazwa: 'dinar kuwejcki', tabela: 'B',
  numerTabeli: '045/B/NBP/2026', kurs: 12.6681, dataTabeli: '2026-11-10',
};
const eur: Kurs = {
  kod: 'EUR', nazwa: 'euro', tabela: 'A',
  numerTabeli: '223/A/NBP/2026', kurs: 4.4032, dataTabeli: '2026-11-17',
};

describe('waluty z trzema miejscami po przecinku', () => {
  it.each(TRZY)('%s: przyjmuje i pokazuje trzy miejsca', (kod) => {
    expect(zaDuzoMiejsc('10,005', kod)).toBe(false);
    expect(parseAmount('10,005', kod)).toBe(10.005);
    expect(parseAmount('1234.567', kod)).toBe(1234.567);
    expect(formatAmount(10.005, kod)).toBe('10,005');
    expect(formatAmount(10, kod)).toBe('10,000');
  });

  it('czwarte miejsce odrzuca', () => {
    expect(zaDuzoMiejsc('10,0055', 'KWD')).toBe(true);
    expect(parseAmount('10,0055', 'KWD')).toBe(0);
  });

  it.each(['KWD', 'EUR'])('%s: 10.005 z kropką to dziesięć tysięcy pięć', (kod) => {
    expect(zaDuzoMiejsc('10.005', kod)).toBe(false);
    expect(parseAmount('10.005', kod)).toBe(10005);
  });

  it('pozostałe waluty i złoty zostają przy dwóch', () => {
    for (const kod of ['EUR', 'USD', 'JPY', 'VND', 'PLN']) {
      expect(parseAmount('10,005', kod)).toBe(0);
      expect(formatAmount(10.5, kod)).toBe('10,50');
    }
  });
});

describe('przeliczenie', () => {
  it('z KWD: złote zaokrąglone do grosza', () => {
    // 10,005 × 12,6681 = 126,7443405
    expect(zloz(10.005, '2026-11-18', kwd).wynikPln).toBe(126.74);
  });

  it('na KWD: wynik zaokrąglony do trzech miejsc', () => {
    // 440,32 ÷ 12,6681 = 34,7581720…
    const p = zloz(100, '2026-11-18', eur, kwd);
    expect(p.wynikPln).toBe(440.32);
    expect(p.wynikDocelowy).toBe(34.758);
  });

  it('z KWD na EUR: wynik nadal do dwóch miejsc', () => {
    // 126,74 ÷ 4,4032 = 28,7836…
    expect(zloz(10.005, '2026-11-18', kwd, eur).wynikDocelowy).toBe(28.78);
  });
});

describe('opis i zestawienie', () => {
  const wpis = (id: number, kwota: number, kurs: Kurs, cel: Kurs | null = null): Wpis => ({
    id, przeliczenie: zloz(kwota, '2026-11-18', kurs, cel),
  });

  it('kopiowany opis podaje kwoty w KWD z trzema miejscami', () => {
    expect(opisDoSchowka(wpis(1, 10.005, kwd).przeliczenie)).toMatch(/^10,005 KWD po kursie 12,6681 zł = 126,74\szł;/);
    expect(opisDoSchowka(wpis(1, 100, eur, kwd).przeliczenie)).toContain('= 34,758 KWD;');
  });

  const z = zestawienie([wpis(1, 10.005, kwd), wpis(2, 0.001, kwd), wpis(3, 10.1, eur)], '', '2026-11-20');

  it('suma w KWD nie gubi trzeciego miejsca', () => {
    expect(z.sumy.map((s) => [s.waluta, s.kwota])).toEqual([['EUR', 10.1], ['KWD', 10.006]]);
  });

  it('Excel pokazuje KWD z trzema miejscami, a EUR i złote z dwoma', () => {
    // Archiwum jest bez kompresji, więc XML da się czytać wprost z bajtów.
    const tresc = new TextDecoder().decode(plikXlsx(z));
    const dok = new DOMParser().parseFromString(tresc.match(/<worksheet.*<\/worksheet>/s)![0], 'application/xml');
    const style = new DOMParser().parseFromString(tresc.match(/<styleSheet.*<\/styleSheet>/s)![0], 'application/xml');
    const formaty = new Map([...style.querySelectorAll('numFmt')].map((f) => [f.getAttribute('numFmtId'), f.getAttribute('formatCode')]));
    const xf = [...style.querySelectorAll('cellXfs > xf')];
    const komorka = (adres: string) => {
      const c = dok.querySelector(`c[r="${adres}"]`)!;
      const id = xf[Number(c.getAttribute('s'))]!.getAttribute('numFmtId');
      return [c.querySelector('v')!.textContent, id === '4' ? '#,##0.00' : formaty.get(id)];
    };
    expect(komorka('C7')).toEqual(['10.005', '#,##0.000']);
    expect(komorka('H7')).toEqual(['126.74', '#,##0.00']);
    expect(komorka('C9')).toEqual(['10.1', '#,##0.00']);
    // Podsumowanie: EUR w wierszu 12, KWD w 13.
    expect(komorka('C12')).toEqual(['10.1', '#,##0.00']);
    expect(komorka('C13')).toEqual(['10.006', '#,##0.000']);
  });
});
