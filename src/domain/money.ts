import { doGroszy } from './grosze';

/**
 * Zaokrąglenie do pełnych groszy — tylko dla sum i różnic kwot.
 *
 * Iloczyny i ilorazy liczymy w `grosze.ts`, bo błąd powstaje już przy samym
 * mnożeniu na liczbach zmiennoprzecinkowych, zanim cokolwiek zaokrąglimy.
 */
export const round2 = doGroszy;

const currency = new Intl.NumberFormat('pl-PL', {
  style: 'currency',
  currency: 'PLN',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const plain = new Intl.NumberFormat('pl-PL', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatPln(value: number): string {
  return currency.format(value);
}

export function formatAmount(value: number): string {
  return plain.format(value);
}

/** Wskaźnik jako procent z maksymalnie dwoma miejscami, np. 0.25 -> "25%". */
export function formatRate(rate: number): string {
  const percent = rate * 100;
  const rounded = Math.round(percent * 100) / 100;
  return `${plain.format(rounded).replace(/,00$/, '')}%`;
}

/**
 * Kurs NBP z pełną dokładnością, jaką podaje tabela.
 *
 * Przy sześciu miejscach po przecinku kurs dongu wyświetlał się jako 0,000143,
 * a wyliczenie szło na dokładniejszej liczbie z API — przez co pomnożenie kwoty
 * przez kurs widoczny na ekranie nie odtwarzało wyniku. Na dowodzie księgowym
 * rachunek musi zgadzać się co do grosza.
 */
const kursowy = new Intl.NumberFormat('pl-PL', {
  minimumFractionDigits: 4,
  maximumFractionDigits: 10,
});

export function formatKurs(kurs: number): string {
  return kursowy.format(kurs);
}

/**
 * Kwota wpisana ręcznie jako zapis z kropką dziesiętną, w zapisie polskim i angielskim.
 *
 * Przecinek jest separatorem dziesiętnym, a kropka i spacja separatorami
 * tysięcy. Pojedyncza kropka bez przecinka bywa jednak dziesiętna — tak kwoty
 * wpisuje się na klawiaturze numerycznej i tak wyglądają po skopiowaniu
 * z systemów anglojęzycznych, więc "80775.00" to osiemdziesiąt tysięcy, a nie
 * osiem milionów. Tysiące oddziela tylko wtedy, gdy stoi za nią dokładnie
 * trzy cyfry, a przed nią od jednej do trzech bez zera na początku: "1.234".
 */
function znormalizuj(raw: string): string {
  const trimmed = raw.replace(/[\s\u00a0]/g, '');
  if (trimmed.includes(',')) return trimmed.replace(/\./g, '').replace(',', '.');
  const dziesietna = /^\d*\.\d+$/.test(trimmed) && !/^[1-9]\d{0,2}\.\d{3}$/.test(trimmed);
  return dziesietna ? trimmed : trimmed.replace(/\./g, '');
}

/** Czy wpisana kwota ma więcej niż dwa miejsca po przecinku. */
export function zaDuzoMiejsc(raw: string): boolean {
  return /^\d*\.\d{3,}$/.test(znormalizuj(raw));
}

/**
 * Parsuje kwotę wpisaną ręcznie; zero oznacza, że nie ma czego przeliczać.
 *
 * Kwoty z ułamkiem grosza nie zaokrąglamy po cichu: ekran pokazywał wtedy
 * 10,01, a liczyło się 10,005. O takim wpisie mówi `zaDuzoMiejsc`.
 */
export function parseAmount(raw: string): number {
  if (zaDuzoMiejsc(raw)) return 0;
  const value = Number(znormalizuj(raw));
  return Number.isFinite(value) && value >= 0 ? value : 0;
}

/** Parsuje procent wpisany ręcznie i przycina go do zakresu od 0 do 100. */
export function parsePercent(raw: string): number | null {
  const trimmed = raw.replace(/[\s\u00a0]/g, '').replace(',', '.');
  if (trimmed === '' || trimmed === '.') return null;
  const value = Number(trimmed);
  if (!Number.isFinite(value)) return null;
  return Math.min(100, Math.max(0, value));
}

/** Procent do wyświetlenia: bez zbędnych zer, z polskim przecinkiem. */
export function formatPercent(value: number): string {
  return new Intl.NumberFormat('pl-PL', { maximumFractionDigits: 4 }).format(value);
}
