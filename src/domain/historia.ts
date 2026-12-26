/**
 * Historia przeliczeń.
 *
 * Notatnik pomocniczy, nie dokumentacja księgowa: siedzi w przeglądarce na
 * jednej maszynie i zniknie razem z danymi witryny. Ma oszczędzić ponownego
 * liczenia, a nie zastąpić dowodu w księgach.
 *
 * Wpis niesie komplet danych potrzebnych na dowodzie — kurs, numer tabeli
 * i jej datę — bo po tygodniu sama kwota i wynik niczego nie tłumaczą.
 */
import { poPolsku, type DataIso } from './dates';
import { formatAmount, formatKurs, formatPln } from './money';
import type { Przeliczenie } from './types';

const KLUCZ = 'kalkulator-walut-historia';

/**
 * Klucz historii w pamięci przeglądarki — osobny dla każdej zalogowanej osoby.
 *
 * Przy wspólnym komputerze w biurze każdy widzi tylko swoje przeliczenia.
 * Bez logowania (wersja lokalna, jednoplikowa) zostaje klucz wspólny.
 */
export function kluczHistorii(login: string | null): string {
  return login ? `${KLUCZ}:${login}` : KLUCZ;
}

/**
 * Historia sprzed wprowadzenia kont przechodzi na pierwszą osobę, która
 * zaloguje się na tym urządzeniu — zamiast przepaść albo być widoczna dla
 * wszystkich.
 */
export function przejmijWspolna(login: string | null): void {
  if (!login) return;
  try {
    const wspolna = localStorage.getItem(KLUCZ);
    const wlasny = kluczHistorii(login);
    if (wspolna !== null && localStorage.getItem(wlasny) === null) localStorage.setItem(wlasny, wspolna);
    localStorage.removeItem(KLUCZ);
  } catch {
    // Zablokowane dane witryny — nie ma czego przenosić.
  }
}

/**
 * Ile wpisów trzymamy. Przy kilkunastu przeliczeniach dziennie to zapas na
 * wiele miesięcy, a localStorage nie zbliża się do swojego limitu.
 */
export const LIMIT = 200;

export interface Wpis {
  /** Znacznik czasu zapisu, w milisekundach — służy też za identyfikator. */
  id: number;
  przeliczenie: Przeliczenie;
}

/** Czy dwa przeliczenia dotyczą tego samego zdarzenia. */
function toSamo(a: Przeliczenie, b: Przeliczenie): boolean {
  return (
    a.kwota === b.kwota &&
    a.kurs.kod === b.kurs.kod &&
    a.dataZdarzenia === b.dataZdarzenia &&
    (a.kursDocelowy?.kod ?? null) === (b.kursDocelowy?.kod ?? null)
  );
}

/**
 * Dopisuje przeliczenie na czoło historii.
 *
 * Powtórzone przeliczenie tego samego zdarzenia nie dubluje wiersza — przy
 * zapisie automatycznym poprawianie kwoty czy daty zasypywałoby historię
 * wariantami tej samej pozycji.
 */
export function dopisz(historia: Wpis[], przeliczenie: Przeliczenie, teraz = Date.now()): Wpis[] {
  const pierwszy = historia[0];
  if (pierwszy && toSamo(pierwszy.przeliczenie, przeliczenie)) return historia;
  return [{ id: teraz, przeliczenie }, ...historia].slice(0, LIMIT);
}

export function usun(historia: Wpis[], id: number): Wpis[] {
  return historia.filter((w) => w.id !== id);
}

/**
 * Cofa usunięcie: wpis wraca przed `nastepny`, czyli wpis, który stał za nim.
 *
 * Sąsiad, a nie numer wiersza, bo w międzyczasie na czele mogły przybyć nowe
 * przeliczenia. Bez sąsiada wpis był ostatni i wraca na koniec.
 */
export function przywroc(historia: Wpis[], wpis: Wpis, nastepny: number | null): Wpis[] {
  const i = historia.findIndex((w) => w.id === nastepny);
  const miejsce = i === -1 ? historia.length : i;
  return [...historia.slice(0, miejsce), wpis, ...historia.slice(miejsce)].slice(0, LIMIT);
}

/** Czy obiekt z pamięci ma kształt, na którym da się polegać. */
function poprawny(kandydat: unknown): kandydat is Wpis {
  if (typeof kandydat !== 'object' || kandydat === null) return false;
  const w = kandydat as Partial<Wpis>;
  const p = w.przeliczenie;
  return (
    typeof w.id === 'number' &&
    typeof p === 'object' && p !== null &&
    typeof p.kwota === 'number' &&
    typeof p.wynikPln === 'number' &&
    typeof p.dataZdarzenia === 'string' &&
    typeof p.kurs === 'object' && p.kurs !== null &&
    typeof p.kurs.kod === 'string' &&
    typeof p.kurs.kurs === 'number' &&
    typeof p.kurs.dataTabeli === 'string'
  );
}

/**
 * Wczytuje historię, odrzucając wpisy uszkodzone.
 *
 * Zawartość pamięci przeglądarki to dane spoza aplikacji: mogła ją zostawić
 * starsza wersja programu albo ktoś, kto zajrzał do narzędzi deweloperskich.
 * Jeden zepsuty wpis nie może wywrócić całego ekranu.
 */
export function wczytaj(klucz = KLUCZ): Wpis[] {
  try {
    const zapisane = localStorage.getItem(klucz);
    if (!zapisane) return [];
    const odczytane: unknown = JSON.parse(zapisane);
    if (!Array.isArray(odczytane)) return [];
    return odczytane.filter(poprawny).slice(0, LIMIT);
  } catch {
    // Tryb prywatny, zablokowane dane witryny albo uszkodzony wpis.
    return [];
  }
}

export function zapisz(historia: Wpis[], klucz = KLUCZ): void {
  try {
    localStorage.setItem(klucz, JSON.stringify(historia));
  } catch {
    // Brak zapisu nie może przerwać liczenia; historia zadziała do zamknięcia okna.
  }
}

export function wyczysc(klucz = KLUCZ): void {
  try {
    localStorage.removeItem(klucz);
  } catch {
    // Jak wyżej — czyszczenie stanu w pamięci i tak się powiedzie.
  }
}

/**
 * Jedna linia opisująca przeliczenie, do wklejenia w opis dowodu.
 *
 * Jedna, bo pola opisu w programach księgowych bywają jednowierszowe, a
 * złamany tekst wkleja się tam jako śmieci. Mieści komplet: rachunek, tabele
 * i obie daty — czyli wszystko, czym trzeba udowodnić wybór kursu.
 */
export function opisDoSchowka(p: Przeliczenie): string {
  const { kurs, kursDocelowy } = p;

  const rachunek = [
    `${formatAmount(p.kwota, kurs.kod)} ${kurs.kod} po kursie ${formatKurs(kurs.kurs)} zł = ${formatPln(p.wynikPln)}`,
  ];
  if (kursDocelowy && p.wynikDocelowy !== null) {
    rachunek.push(
      `${formatPln(p.wynikPln)} ÷ ${formatKurs(kursDocelowy.kurs)} zł = ` +
        `${formatAmount(p.wynikDocelowy, kursDocelowy.kod)} ${kursDocelowy.kod}`,
    );
  }

  const rozneTabele = kursDocelowy !== null && kursDocelowy.numerTabeli !== kurs.numerTabeli;
  const tabele = rozneTabele
    ? `tabele ${kurs.numerTabeli} z ${poPolsku(kurs.dataTabeli)} oraz ` +
      `${kursDocelowy.numerTabeli} z ${poPolsku(kursDocelowy.dataTabeli)}`
    : `tabela ${kurs.numerTabeli} z ${poPolsku(kurs.dataTabeli)}`;

  return `${rachunek.join('; ')}; ${tabele}; zdarzenie gospodarcze ${poPolsku(p.dataZdarzenia)}`;
}

/** Po czym układamy historię. `zapis` to kolejność liczenia, czyli stan domyślny. */
export type Klucz = 'zapis' | 'data' | 'kwota' | 'wynik';
export type Kierunek = 'rosnaco' | 'malejaco';

export interface Uklad {
  klucz: Klucz;
  kierunek: Kierunek;
  /** Kod waluty, która ma wystąpić we wpisie; null oznacza wszystkie. */
  waluta: string | null;
  /** Najwcześniejsza data zdarzenia, włącznie; null oznacza bez ograniczenia. */
  od: DataIso | null;
  /** Najpóźniejsza data zdarzenia, włącznie; null oznacza bez ograniczenia. */
  doDnia: DataIso | null;
}

export const UKLAD_DOMYSLNY: Uklad = {
  klucz: 'zapis', kierunek: 'malejaco', waluta: null, od: null, doDnia: null,
};

/** Czy układ zawęża albo przestawia historię względem stanu wyjściowego. */
export function czyZmieniony(uklad: Uklad): boolean {
  return uklad.klucz !== 'zapis' || uklad.waluta !== null || uklad.od !== null || uklad.doDnia !== null;
}

/** Czy wpis dotyczy tej waluty — po którejkolwiek stronie przeliczenia. */
function dotyczy(wpis: Wpis, kod: string): boolean {
  const { kurs, kursDocelowy } = wpis.przeliczenie;
  return kurs.kod === kod || kursDocelowy?.kod === kod;
}

/**
 * Waluty obecne w historii, wraz z liczbą wpisów.
 *
 * Lista filtra bierze się z samych danych, a nie ze spisu NBP: nie ma sensu
 * oferować wyboru waluty, której nigdy się nie przeliczało.
 */
export function uzyteWaluty(historia: Wpis[]): { kod: string; ile: number }[] {
  const liczniki = new Map<string, number>();
  for (const wpis of historia) {
    const { kurs, kursDocelowy } = wpis.przeliczenie;
    for (const kod of new Set([kurs.kod, kursDocelowy?.kod].filter((k): k is string => !!k))) {
      liczniki.set(kod, (liczniki.get(kod) ?? 0) + 1);
    }
  }
  return [...liczniki].map(([kod, ile]) => ({ kod, ile })).sort((a, b) => a.kod.localeCompare(b.kod));
}

/** Wartość, po której porównujemy wpisy przy danym kluczu. */
function miara(wpis: Wpis, klucz: Klucz): number | string {
  const p = wpis.przeliczenie;
  if (klucz === 'data') return p.dataZdarzenia;
  // Kwota w walucie obcej: porównywalna dopiero po zawężeniu do jednej waluty,
  // bo milion dongów i dwieście euro to nie jest ta sama skala.
  if (klucz === 'kwota') return p.kwota;
  // Wynik w złotych to jedyna liczba wspólna dla wszystkich walut.
  if (klucz === 'wynik') return p.wynikPln;
  return wpis.id;
}

/**
 * Historia po zastosowaniu filtra i sortowania.
 *
 * Sortowanie jest stabilne, więc wpisy o równej mierze — na przykład dwa
 * przeliczenia z tego samego dnia — zachowują kolejność liczenia.
 */
export function ulozHistorie(historia: Wpis[], uklad: Uklad): Wpis[] {
  // Zakres dat po dacie zdarzenia, a nie po dacie liczenia: wyjazd z marca
  // przeliczany w kwietniu ma trafić do zestawienia marcowego.
  const wybrane = historia.filter((w) => {
    const data = w.przeliczenie.dataZdarzenia;
    if (uklad.waluta && !dotyczy(w, uklad.waluta)) return false;
    if (uklad.od && data < uklad.od) return false;
    if (uklad.doDnia && data > uklad.doDnia) return false;
    return true;
  });
  const znak = uklad.kierunek === 'rosnaco' ? 1 : -1;

  return wybrane.sort((a, b) => {
    const x = miara(a, uklad.klucz);
    const y = miara(b, uklad.klucz);
    if (x === y) return 0;
    return (x < y ? -1 : 1) * znak;
  });
}
