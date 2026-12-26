/**
 * Daty kalendarzowe bez strefy czasowej.
 *
 * Oryginalny kalkulator mieszał `toISOString()`, które działa w UTC, z metodami
 * `getDate()` i `setDate()`, które działają w czasie lokalnym. W Polsce zwykle
 * wychodziło dobrze, ale latem między północą a drugą w nocy data zdarzenia
 * cofała się o dobę. Tutaj wszystkie rachunki idą po UTC, a jedynym miejscem
 * czytającym zegar lokalny jest `dzisiaj`.
 */

/** Data kalendarzowa w zapisie RRRR-MM-DD. */
export type DataIso = string;

const WZORZEC = /^\d{4}-\d{2}-\d{2}$/;

export function czyPoprawnaData(wartosc: string): wartosc is DataIso {
  if (!WZORZEC.test(wartosc)) return false;
  const d = naDate(wartosc);
  return !Number.isNaN(d.getTime()) && naIso(d) === wartosc;
}

function naDate(data: DataIso): Date {
  const [rok, miesiac, dzien] = data.split('-').map(Number);
  return new Date(Date.UTC(rok, miesiac - 1, dzien));
}

function naIso(data: Date): DataIso {
  return data.toISOString().slice(0, 10);
}

/** Dzisiejsza data według zegara użytkownika, nie według UTC. */
export function dzisiaj(zegar: Date = new Date()): DataIso {
  const rok = zegar.getFullYear();
  const miesiac = String(zegar.getMonth() + 1).padStart(2, '0');
  const dzien = String(zegar.getDate()).padStart(2, '0');
  return `${rok}-${miesiac}-${dzien}`;
}

export function przesun(data: DataIso, oDni: number): DataIso {
  const d = naDate(data);
  d.setUTCDate(d.getUTCDate() + oDni);
  return naIso(d);
}

/** 0 to niedziela, 6 to sobota. */
export function dzienTygodnia(data: DataIso): number {
  return naDate(data).getUTCDay();
}

export function czyWeekend(data: DataIso): boolean {
  const dzien = dzienTygodnia(data);
  return dzien === 0 || dzien === 6;
}

/** Święta o stałej dacie: miesiąc i dzień oraz pierwszy rok, w którym były wolne. */
const SWIETA_STALE: Record<string, number> = {
  '01-01': 0, '01-06': 2011, '05-01': 0, '05-03': 0, '08-15': 0,
  '11-01': 0, '11-11': 0, '12-24': 2025, '12-25': 0, '12-26': 0,
};

/** Niedziela wielkanocna w kalendarzu gregoriańskim (algorytm Meeusa). */
function wielkanoc(rok: number): DataIso {
  const a = rok % 19;
  const b = Math.floor(rok / 100);
  const c = rok % 100;
  const d = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
  const e = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - d - (c % 4)) % 7;
  const f = d + e - 7 * Math.floor((a + 11 * d + 22 * e) / 451) + 114;
  return naIso(new Date(Date.UTC(rok, Math.floor(f / 31) - 1, (f % 31) + 1)));
}

/**
 * Święto z ustawy o dniach wolnych od pracy, na które mógłby przypaść dzień kursu.
 *
 * Wielkanoc i Zielone Świątki to zawsze niedziele, więc wystarcza dla nich
 * `czyWeekend`. Nie ma tu 12 listopada 2018: był wolny jednorazowo, ale NBP
 * ogłosił wtedy tabelę 219/A/NBP/2018 i jej pominięcie zmieniłoby kurs.
 */
export function czySwieto(data: DataIso): boolean {
  const rok = Number(data.slice(0, 4));
  const odRoku = SWIETA_STALE[data.slice(5)];
  if (odRoku !== undefined) return rok >= odRoku;
  const niedziela = wielkanoc(rok);
  return data === przesun(niedziela, 1) || data === przesun(niedziela, 60);
}

/** Dzień, w którym NBP ogłasza tabelę A: ani weekend, ani święto. */
export function czyRoboczy(data: DataIso): boolean {
  return !czyWeekend(data) && !czySwieto(data);
}

/**
 * Ostatni dzień roboczy poprzedzający wskazaną datę.
 *
 * Tego kursu wymaga art. 11a ustawy o PIT oraz art. 15a ustawy o CIT przy
 * przeliczaniu transakcji walutowych.
 */
export function poprzedniDzienRoboczy(data: DataIso): DataIso {
  let wynik = przesun(data, -1);
  while (!czyRoboczy(wynik)) wynik = przesun(wynik, -1);
  return wynik;
}

/** Święta od poniedziałku do piątku między dniem kursu a zdarzeniem, od najstarszego. */
export function pominieteSwieta(data: DataIso): DataIso[] {
  const swieta: DataIso[] = [];
  for (let d = przesun(data, -1); !czyRoboczy(d); d = przesun(d, -1)) {
    if (!czyWeekend(d)) swieta.unshift(d);
  }
  return swieta;
}

/** Data w zapisie polskim, do pokazania użytkownikowi. */
export function poPolsku(data: DataIso): string {
  const [rok, miesiac, dzien] = data.split('-');
  return `${dzien}.${miesiac}.${rok}`;
}
