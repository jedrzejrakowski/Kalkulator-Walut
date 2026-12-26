import { describe, expect, it } from 'vitest';
import {
  czyPoprawnaData, czyWeekend, dzisiaj, poPolsku, poprzedniDzienRoboczy, przesun,
} from '../dates';

describe('daty kalendarzowe', () => {
  it('cofa się na piątek, gdy zdarzenie wypada w poniedziałek', () => {
    expect(poprzedniDzienRoboczy('2026-06-22')).toBe('2026-06-19');
  });

  it('dla zdarzenia w środę bierze wtorek', () => {
    expect(poprzedniDzienRoboczy('2026-06-24')).toBe('2026-06-23');
  });

  it('dla zdarzenia w niedzielę bierze piątek', () => {
    expect(poprzedniDzienRoboczy('2026-06-21')).toBe('2026-06-19');
  });

  it('przechodzi przez granicę roku', () => {
    expect(poprzedniDzienRoboczy('2027-01-01')).toBe('2026-12-31');
    expect(przesun('2026-12-31', 1)).toBe('2027-01-01');
  });

  it('przechodzi przez luty roku przestępnego', () => {
    expect(przesun('2028-02-28', 1)).toBe('2028-02-29');
    expect(przesun('2026-02-28', 1)).toBe('2026-03-01');
  });

  it('rozpoznaje weekend', () => {
    expect(czyWeekend('2026-06-20')).toBe(true);
    expect(czyWeekend('2026-06-21')).toBe(true);
    expect(czyWeekend('2026-06-22')).toBe(false);
  });

  it('bierze dzisiejszą datę z zegara lokalnego, nie z UTC', () => {
    // Pierwsza w nocy czasu polskiego latem to jeszcze poprzedni dzień w UTC.
    // Oryginalny kalkulator podstawiał w tym momencie wczorajszą datę.
    const oPierwszejWNocy = new Date(2026, 5, 24, 1, 30);
    expect(dzisiaj(oPierwszejWNocy)).toBe('2026-06-24');
  });

  it('odrzuca daty niepoprawne', () => {
    expect(czyPoprawnaData('2026-06-24')).toBe(true);
    expect(czyPoprawnaData('2026-02-30')).toBe(false);
    expect(czyPoprawnaData('24.06.2026')).toBe(false);
    expect(czyPoprawnaData('')).toBe(false);
  });

  it('pokazuje datę po polsku', () => {
    expect(poPolsku('2026-06-24')).toBe('24.06.2026');
  });
});

describe('dzień kursu a polskie święta', () => {
  it.each([
    ['11 listopada', '2026-11-12', '2026-11-10'],
    ['Wigilia i oba dni Bożego Narodzenia, potem weekend', '2025-12-29', '2025-12-23'],
    ['Nowy Rok', '2026-01-02', '2025-12-31'],
    ['Trzech Króli', '2026-01-07', '2026-01-05'],
    ['Poniedziałek Wielkanocny, za nim weekend', '2026-04-07', '2026-04-03'],
    ['Boże Ciało', '2026-06-05', '2026-06-03'],
    ['1 i 3 maja', '2023-05-04', '2023-05-02'],
    ['15 sierpnia', '2025-08-18', '2025-08-14'],
    ['Wszystkich Świętych', '2027-11-02', '2027-10-29'],
  ])('pomija: %s', (_opis, zdarzenie, dzienKursu) => {
    expect(poprzedniDzienRoboczy(zdarzenie)).toBe(dzienKursu);
  });

  it('Wigilia jest wolna dopiero od 2025 roku', () => {
    expect(poprzedniDzienRoboczy('2024-12-27')).toBe('2024-12-24');
  });

  it('Trzech Króli jest wolne dopiero od 2011 roku', () => {
    expect(poprzedniDzienRoboczy('2010-01-07')).toBe('2010-01-06');
    expect(poprzedniDzienRoboczy('2011-01-07')).toBe('2011-01-05');
  });

  it('zostawia 12 listopada 2018, bo NBP ogłosił wtedy tabelę', () => {
    expect(poprzedniDzienRoboczy('2018-11-13')).toBe('2018-11-12');
  });
});
