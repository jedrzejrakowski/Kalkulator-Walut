#!/usr/bin/env node
/**
 * Weryfikacja kalkulatora w prawdziwej przeglądarce, na lokalnym serwerze.
 *
 *   node .claude/skills/verify-kalkulator-walut/verify.mjs doctor
 *   node .claude/skills/verify-kalkulator-walut/verify.mjs drive all
 *   node .claude/skills/verify-kalkulator-walut/verify.mjs drive swieto zaokraglenia
 *   ... --live    kursy z prawdziwego api.nbp.pl zamiast z nagrania
 *
 * Oczekiwane kwoty są wpisane na stałe i policzone poza aplikacją (Decimal).
 * Nie importuj tu niczego z src/ — test liczyłby wtedy wynik tym samym kodem.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const TU = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(TU, '../../..');
// „Dzisiaj" jest stałe, żeby kalendarz otwierał się zawsze na listopadzie 2026.
const DZIS = '2026-11-20T10:00:00+01:00';
const NAGRANIE = JSON.parse(readFileSync(path.join(TU, 'nbp-nagranie.json'), 'utf8'));

const argumenty = process.argv.slice(2);
const naZywo = argumenty.includes('--live');
const [polecenie, ...wskazane] = argumenty.filter((a) => a !== '--live');

/* ---------- NBP z nagrania ---------- */

const BRAK = { status: 404, contentType: 'text/plain', body: '404 NotFound - Not Found - Brak danych' };
const json = (dane) => ({ status: 200, contentType: 'application/json', body: JSON.stringify(dane) });

/**
 * Odpowiedź taka jak z API NBP. Pytanie, na które nagranie nie zna odpowiedzi,
 * kończy się wyjątkiem: ciche 404 udawałoby święto i dawało zły kurs.
 */
function zNagrania(adres) {
  const { pathname } = new URL(adres);
  const tabele = pathname.match(/\/tables\/([ab])\/$/);
  if (tabele) {
    const t = tabele[1].toUpperCase();
    const ostatnie = new Map(NAGRANIE.filter((n) => n.table === t).map((n) => [n.code, n]));
    const pozycje = [...ostatnie.values()];
    const { no, effectiveDate } = pozycje[0].rates.at(-1);
    const rates = pozycje.map((n) => ({ currency: n.currency, code: n.code, mid: n.rates.at(-1).mid }));
    return json([{ table: t, no, effectiveDate, rates }]);
  }
  const kurs = pathname.match(/\/rates\/([ab])\/([a-z]{3})\/([\d-]{10})\/([\d-]{10})\/$/);
  if (!kurs) throw new Error(`Nagranie nie zna adresu ${adres}`);
  const [, tabela, kod, od, doDnia] = kurs;
  const waluta = NAGRANIE.filter((n) => n.code === kod.toUpperCase());
  if (waluta.length === 0) throw new Error(`Nagranie nie ma waluty ${kod.toUpperCase()}`);
  const wTabeli = waluta.filter((n) => n.table === tabela.toUpperCase());
  if (wTabeli.length === 0) return BRAK;
  const n = wTabeli.find((x) => x.od <= doDnia && doDnia <= x.do);
  const rates = n?.rates.filter((r) => r.effectiveDate >= od && r.effectiveDate <= doDnia) ?? [];
  if (!n || (rates.length === 0 && od < n.od)) throw new Error(`Nagranie nie obejmuje ${kod} ${od}–${doDnia}`);
  return rates.length ? json({ table: n.table, currency: n.currency, code: n.code, rates }) : BRAK;
}

/* ---------- uruchomienie ---------- */

async function uruchom() {
  let chromium;
  try {
    ({ chromium } = createRequire(import.meta.url)('playwright'));
  } catch {
    throw new Error('Brak Playwrighta: npm i --no-save playwright && npx playwright install chromium');
  }
  const { createServer } = await import('vite');
  const pamiec = mkdtempSync(path.join(tmpdir(), 'kw-vite-'));
  let serwer;
  let przegladarka;
  const zamknij = async () => {
    await przegladarka?.close();
    await serwer?.close();
    rmSync(pamiec, { recursive: true, force: true });
  };
  try {
    // Bez strictPort Vite bierze kolejny wolny port, więc przebiegi mogą iść równolegle.
    serwer = await createServer({
      root: REPO,
      configFile: path.join(REPO, 'vite.config.ts'),
      cacheDir: pamiec,
      logLevel: 'error',
      server: { host: '127.0.0.1', port: 5199, hmr: false },
    });
    await serwer.listen();
    // Paski przewijania jak w Windows: ich pojawienie się zwęża stronę i może przesunąć pola.
    przegladarka = await chromium.launch({ ignoreDefaultArgs: ['--hide-scrollbars'] });
    return { adres: `http://127.0.0.1:${serwer.httpServer.address().port}`, przegladarka, zamknij };
  } catch (e) {
    await zamknij();
    throw e;
  }
}

/** Czysta karta: pusta historia, polska strefa, żadnego ruchu poza localhost i NBP. */
async function nowaKarta({ adres, przegladarka }, zapis, opcje = {}) {
  const kontekst = await przegladarka.newContext({
    locale: 'pl-PL', timezoneId: 'Europe/Warsaw', serviceWorkers: 'block',
    viewport: { width: 1440, height: 1000 }, permissions: ['clipboard-read', 'clipboard-write'],
    ...opcje,
  });
  await kontekst.clock.install({ time: new Date(DZIS) });
  await kontekst.route('**/*', async (trasa) => {
    const url = trasa.request().url();
    const { origin, hostname } = new URL(url);
    if (origin === adres) return trasa.continue();
    if (hostname === 'api.nbp.pl') {
      zapis.zapytania.push(url);
      if (naZywo) return trasa.continue();
      try {
        return await trasa.fulfill(zNagrania(url));
      } catch (e) {
        zapis.klopoty.push(e.message);
        return trasa.abort();
      }
    }
    // Kroje z Google nie wpływają na wynik; każdy inny host to błąd przebiegu.
    if (!/^fonts\.(googleapis|gstatic)\.com$/.test(hostname)) zapis.klopoty.push(`Ruch poza localhost: ${url}`);
    return trasa.abort();
  });
  const strona = await kontekst.newPage();
  strona.on('pageerror', (e) => zapis.klopoty.push(`Wyjątek na stronie: ${e.message}`));
  await strona.goto(adres);
  // Gotowa dopiero z listą walut; wcześniej w tym miejscu stoi zwykłe pole tekstowe.
  await lista(strona, 'Waluta').waitFor({ timeout: 30_000 }).catch(() => {
    throw new Error(['Lista walut się nie wczytała.', ...zapis.klopoty].join(' '));
  });
  return strona;
}

/* ---------- czynności użytkownika ---------- */

// Nazwa przycisku to etykieta i nazwa waluty („Przelicz na złoty polski"), łatwa
// do pomylenia z „Przelicz na złote" — stąd zawężenie do przycisków z listą.
const lista = (s, etykieta) =>
  s.getByRole('button', { name: new RegExp(`^${etykieta} `) }).and(s.locator('[aria-haspopup="listbox"]'));

const czysty = (s) => s.replace(/\s+/g, ' ').trim();
const wynik = (s) => s.locator('.kol-wynik');
const wiersz = async (s, nazwa) =>
  czysty(await wynik(s).getByRole('row', { name: nazwa }).getByRole('cell').innerText());
const opisWiersza = async (s, nazwa) =>
  czysty(await wynik(s).getByRole('row', { name: nazwa }).getByRole('rowheader').innerText());
const duzy = async (s) => czysty(await wynik(s).locator('.big-result__value').innerText());
const podpowiedz = async (s) => czysty(await s.locator('.pole-daty .field-hint').innerText());
const ostrzezenie = async (s) => czysty((await wynik(s).locator('.warning').allInnerTexts()).join(' '));

async function wybierzWalute(s, etykieta, szukanie, fraza, kod) {
  await lista(s, etykieta).click();
  await s.getByRole('combobox', { name: szukanie, exact: true }).fill(fraza);
  await s.getByRole('option', { name: new RegExp(`^${kod}`) }).click();
}
const zrodlo = (s, fraza, kod) => wybierzWalute(s, 'Waluta', 'Szukaj waluty', fraza, kod);
const cel = (s, fraza, kod) => wybierzWalute(s, 'Przelicz na', 'Szukaj waluty docelowej', fraza, kod);

async function policz(s, { kwota, data }) {
  if (kwota) await s.getByLabel('Kwota w walucie obcej').fill(kwota);
  if (data) await s.getByLabel('Data zdarzenia gospodarczego').fill(data);
  const przycisk = s.getByRole('button', { name: /^Przelicz na (złote|[A-Z]{3})$/ });
  await przycisk.click();
  // W trakcie liczenia przycisk nazywa się „Pobieranie kursu z NBP…"; powrót
  // nazwy znaczy, że wynik na ekranie jest już nowy.
  await przycisk.waitFor();
  const blad = wynik(s).getByRole('alert');
  if (await blad.count()) throw new Error(`Aplikacja pokazała błąd: ${czysty(await blad.innerText())}`);
}

/* ---------- przebiegi ---------- */

const PRZEBIEGI = {
  async przeliczenie(s, t) {
    await policz(s, { kwota: '1234,56', data: '2026-11-18' });
    await t.dowod('eur-na-zlote');
    t.rowne('1234,56 EUR po 4,4032', await duzy(s), '5436,01 zł');
    t.rowne('kurs', await wiersz(s, /^Kurs EUR/), '4,4032 zł');
    t.zawiera('tabela i data', await opisWiersza(s, /^Kurs EUR/), '223/A/NBP/2026 tabela z 17.11.2026');
    t.rowne('bez ostrzeżenia w zwykły dzień', await ostrzezenie(s), '');

    await policz(s, { kwota: '1234.56' });
    t.rowne('zapis z kropką daje to samo', await duzy(s), '5436,01 zł');

    await cel(s, 'dolar', 'USD');
    await policz(s, {});
    await t.dowod('eur-na-usd');
    t.rowne('EUR na USD przez złotego', await duzy(s), '1358,26 USD');
    t.rowne('kwota do ksiąg', await wiersz(s, /^Wartość w złotych/), '5436,01 zł');
    t.rowne('kurs USD', await wiersz(s, /^Kurs USD/), '4,0022 zł');

    await cel(s, 'zloty', 'PLN');
    await zrodlo(s, 'dong', 'VND');
    await policz(s, { kwota: '2500000' });
    await t.dowod('vnd-tabela-b');
    t.rowne('VND z tabeli B', await duzy(s), '381,20 zł');
    t.rowne('podpowiedź pod walutą', czysty(await s.locator('.kol-formularz').getByText(/^Kurs VND pochodzi/).innerText()),
      'Kurs VND pochodzi z tabeli B, ogłaszanej raz w tygodniu, zwykle w środy.');
    t.rowne('kurs VND z pełną dokładnością', await wiersz(s, /^Kurs VND/), '0,00015248 zł');

    // Tylko VND ma starszą tabelę (z 10.11); kurs EUR jest z wymaganego 17.11.
    await zrodlo(s, 'EUR', 'EUR');
    await cel(s, 'VND', 'VND');
    await policz(s, { kwota: '100' });
    await t.dowod('eur-na-vnd-dwie-tabele');
    t.rowne('EUR na VND', await duzy(s), '2 887 722,98 VND');
    t.rowne('ostrzeżenie dotyczy tylko VND', await ostrzezenie(s),
      'Tabela B jest ogłaszana raz w tygodniu, zwykle w środy. Ostatni kurs VND do 17.11.2026 włącznie pochodzi z 10.11.2026 i to on obowiązuje.');
  },

  async zaokraglenia(s, t) {
    // 62 × 4,3925 = 272,335 równo; na liczbach zmiennoprzecinkowych wychodzi 272,33.
    await policz(s, { kwota: '62', data: '2026-11-09' });
    await t.dowod('polowka-272-335');
    t.rowne('62 EUR × 4,3925 = 272,335', await duzy(s), '272,34 zł');
    // 990 × 4,3895 = 4345,605 równo; zmiennoprzecinkowo 4345,60.
    await policz(s, { kwota: '990', data: '2026-11-12' });
    await t.dowod('polowka-4345-605');
    t.rowne('990 EUR × 4,3895 = 4345,605', await duzy(s), '4345,61 zł');
    // 1,05 × 4,4032 = 4,62336: 4,62 / 4,0022 = 1,15; bez zaokrąglenia po drodze byłoby 1,16.
    await cel(s, 'USD', 'USD');
    await policz(s, { kwota: '1,05', data: '2026-11-18' });
    await t.dowod('zaokraglenie-przed-dzieleniem');
    t.rowne('złote zaokrąglone przed dzieleniem', await wiersz(s, /^Wartość w złotych/), '4,62 zł');
    t.rowne('1,05 EUR na USD', await duzy(s), '1,15 USD');
    // Trzecie miejsce po przecinku: komunikat zamiast cichego zaokrąglenia.
    await cel(s, 'PLN', 'PLN');
    const pole = s.getByLabel('Kwota w walucie obcej');
    const przycisk = s.getByRole('button', { name: 'Przelicz na złote', exact: true });
    for (const kwota of ['10,005', '1234.567']) {
      await pole.fill(kwota);
      await pole.blur();
      t.zawiera(`${kwota}: komunikat`, czysty((await s.locator('.kol-formularz').getByRole('alert').allInnerTexts()).join(' ')),
        'Kwota ma więcej niż dwa miejsca po przecinku.');
      t.rowne(`${kwota}: wpis bez zmian`, await pole.inputValue(), kwota);
      t.rowne(`${kwota}: nie da się przeliczyć`, await przycisk.isDisabled(), true);
    }
    await t.dowod('kwota-z-trzema-miejscami');
    t.rowne('na ekranie zostaje poprzedni wynik', await duzy(s), '1,15 USD');
    await policz(s, { kwota: '10,01' });
    t.rowne('po poprawieniu 10,01 EUR × 4,4032', await duzy(s), '44,08 zł');
  },

  async weekend(s, t) {
    // Data z kalendarza: stopka zapowiada kurs jeszcze przed kliknięciem.
    await s.getByLabel('Kwota w walucie obcej').fill('1234,56');
    await s.getByRole('button', { name: 'Otwórz kalendarz' }).click();
    const kalendarz = s.getByRole('dialog', { name: 'Wybór daty zdarzenia' });
    const niedziela = kalendarz.getByRole('button', { name: '08.11.2026', exact: true });
    await niedziela.hover();
    t.rowne('stopka kalendarza', czysty(await kalendarz.locator('.kalendarz__stopka').innerText()),
      'Zdarzenie 08.11.2026 wypada w niedzielę — kurs pójdzie z 06.11.2026, ostatniego dnia roboczego przed nim.');
    await t.dowod('kalendarz-niedziela');
    await niedziela.click();
    for (const [dzien, data] of [['niedziela', null], ['sobota', '2026-11-07'], ['poniedziałek', '2026-11-09']]) {
      await policz(s, { data });
      await t.dowod(`zdarzenie-${dzien.replace('ł', 'l')}`);
      t.rowne(`${dzien}: wynik`, await duzy(s), '5422,80 zł');
      t.zawiera(`${dzien}: piątkowa tabela`, await opisWiersza(s, /^Kurs EUR/), '217/A/NBP/2026 tabela z 06.11.2026');
      t.rowne(`${dzien}: wymagany dzień`, await wiersz(s, /^Wymagany dzień kursu/), '06.11.2026');
      t.rowne(`${dzien}: bez ostrzeżenia`, await ostrzezenie(s), '');
    }
  },

  async swieto(s, t) {
    // Środa 11.11 to święto, więc wymagany jest kurs z wtorku.
    await policz(s, { kwota: '1234,56', data: '2026-11-12' });
    await t.dowod('po-11-listopada');
    t.rowne('11.11: wynik', await duzy(s), '5419,10 zł');
    t.zawiera('11.11: tabela', await opisWiersza(s, /^Kurs EUR/), '219/A/NBP/2026 tabela z 10.11.2026');
    t.rowne('11.11: wymagany dzień', await wiersz(s, /^Wymagany dzień kursu/), '10.11.2026');
    t.rowne('11.11: podpowiedź pod datą', await podpowiedz(s),
      'Kurs zostanie pobrany z 10.11.2026 lub z ostatniej wcześniejszej tabeli. Pominięto święto: 11.11.2026.');
    t.rowne('11.11: bez ostrzeżenia', await ostrzezenie(s), '');
    await s.getByRole('button', { name: 'Otwórz kalendarz' }).click();
    const kalendarz = s.getByRole('dialog', { name: 'Wybór daty zdarzenia' });
    await kalendarz.getByRole('button', { name: '12.11.2026', exact: true }).hover();
    await t.dowod('kalendarz-ze-swietem');
    t.rowne('11.11: stopka kalendarza', czysty(await kalendarz.locator('.kalendarz__stopka').innerText()),
      'Zdarzenie 12.11.2026 wypada w czwartek — kurs pójdzie z 10.11.2026, ostatniego dnia roboczego przed nim.');
    await s.keyboard.press('Escape');

    // Święta i weekend razem: 24, 25 i 26 grudnia 2025, potem sobota i niedziela.
    await policz(s, { data: '2025-12-29' });
    await t.dowod('po-bozym-narodzeniu');
    t.rowne('Boże Narodzenie: wynik', await duzy(s), '5218,98 zł');
    t.zawiera('Boże Narodzenie: tabela', await opisWiersza(s, /^Kurs EUR/), '248/A/NBP/2025 tabela z 23.12.2025');
    t.rowne('Boże Narodzenie: wymagany dzień', await wiersz(s, /^Wymagany dzień kursu/), '23.12.2025');
    t.rowne('Boże Narodzenie: podpowiedź pod datą', await podpowiedz(s),
      'Kurs zostanie pobrany z 23.12.2025 lub z ostatniej wcześniejszej tabeli. Pominięto święta: 24.12.2025, 25.12.2025, 26.12.2025.');
    t.rowne('Boże Narodzenie: bez ostrzeżenia', await ostrzezenie(s), '');

    // Tabela B w tygodniu ze świętem w środę wyszła we wtorek.
    await zrodlo(s, 'VND', 'VND');
    await policz(s, { kwota: '2500000', data: '2026-11-13' });
    await t.dowod('tabela-b-po-swiecie');
    t.rowne('tabela B: wynik', await duzy(s), '381,20 zł');
    t.zawiera('tabela B: numer', await opisWiersza(s, /^Kurs VND/), '045/B/NBP/2026 tabela z 10.11.2026');
    t.zawiera('tabela B: ostrzeżenie', await ostrzezenie(s), 'Ostatni kurs VND do 12.11.2026 włącznie pochodzi z 10.11.2026');
  },

  async 'trzy-miejsca'(s, t) {
    const pole = s.getByLabel('Kwota w walucie obcej');
    const przycisk = s.getByRole('button', { name: 'Przelicz na złote', exact: true });
    const komunikat = async () => czysty((await s.locator('.kol-formularz').getByRole('alert').allInnerTexts()).join(' '));

    // 10,005 × 12,6681 = 126,7443405
    await zrodlo(s, 'kuwej', 'KWD');
    await policz(s, { kwota: '10,005', data: '2026-11-18' });
    await t.dowod('kwd-na-zlote');
    t.rowne('10,005 KWD na złote, do grosza', await duzy(s), '126,74 zł');
    t.rowne('kwota z trzema miejscami w wyniku', czysty(await wynik(s).locator('.big-result__label').innerText()), 'za 10,005 KWD');
    t.zawiera('i we wskazówce', czysty(await wynik(s).locator('ul.notes').innerText()), 'jako równowartość 10,005 KWD.');

    await zrodlo(s, 'EUR', 'EUR');
    await t.dowod('zmiana-kwd-na-eur');
    t.zawiera('po zmianie na EUR: komunikat', await komunikat(), 'więcej niż dwa miejsca po przecinku');
    t.rowne('po zmianie na EUR: wpis bez zmian', await pole.inputValue(), '10,005');
    t.rowne('po zmianie na EUR: nie da się przeliczyć', await przycisk.isDisabled(), true);
    await zrodlo(s, 'KWD', 'KWD');
    t.rowne('powrót do KWD: bez komunikatu', await komunikat(), '');
    t.rowne('powrót do KWD: da się przeliczyć', await przycisk.isEnabled(), true);

    await pole.fill('10,0055');
    t.zawiera('czwarte miejsce: komunikat', await komunikat(), 'więcej niż trzy miejsca po przecinku');
    await policz(s, { kwota: '10.005' });
    t.rowne('10.005 z kropką to 10 005 KWD', await duzy(s), '126 744,34 zł');

    // 440,32 / 12,6681 = 34,7581…
    await zrodlo(s, 'EUR', 'EUR');
    await cel(s, 'KWD', 'KWD');
    await policz(s, { kwota: '100' });
    await t.dowod('eur-na-kwd');
    t.rowne('100 EUR na KWD, do trzech miejsc', await duzy(s), '34,758 KWD');
    t.rowne('złote po drodze do grosza', await wiersz(s, /^Wartość w złotych/), '440,32 zł');

    await s.getByRole('button', { name: /^Historia/ }).click();
    await t.dowod('historia');
    const wiersze = s.locator('table.historia tbody tr');
    t.zawiera('historia: wynik w KWD', czysty(await wiersze.nth(0).innerText()), '34,758 KWD');
    t.zawiera('historia: kwota w KWD', czysty(await wiersze.nth(2).innerText()), '10,005 KWD');
    await wiersze.nth(2).getByRole('button', { name: 'Kopiuj opis' }).click();
    await wiersze.nth(2).getByRole('button', { name: 'Skopiowano' }).waitFor();
    t.zawiera('skopiowany opis', czysty(await s.evaluate(() => navigator.clipboard.readText())),
      '10,005 KWD po kursie 12,6681 zł = 126,74 zł;');

    // Wydruk jest w dokumencie, ale na ekranie ukryty, stąd textContent.
    const druk = async (n) => (await s.locator('.druk__tabela tbody tr').nth(n).locator('td').allTextContents()).map(czysty);
    t.rowne('wydruk: wiersz', (await druk(0)).slice(2, 4).join(' '), '10,005 KWD');
    t.rowne('wydruk: suma KWD', (await druk(4)).join(' '), 'KWD 2 10 015,005 126 871,08');
    const [pobrany] = await Promise.all([s.waitForEvent('download'), s.getByRole('button', { name: 'Excel' }).click()]);
    await pobrany.saveAs(t.plik('zestawienie.xlsx'));
    // Archiwum bez kompresji: XML widać wprost. Format każdej komórki sprawdza trzyMiejsca.test.ts.
    const excel = readFileSync(t.plik('zestawienie.xlsx'), 'utf8');
    t.rowne('Excel: kwota 10.005 i format z trzema miejscami',
      /<c r="C7"[^>]*><v>10\.005<\/v>/.test(excel) && excel.includes('formatCode="#,##0.000"'), true);
  },

  async telefon(_, t) {
    const telefon = (width, height, reszta) => t.karta({ viewport: { width, height }, isMobile: true, hasTouch: true, ...reszta });
    // Zapisuje kolejne położenia strony: skok to jedno, animacja — wiele.
    const sledz = (s) => s.evaluate(() => {
      window.polozenia = [];
      addEventListener('scroll', () => window.polozenia.push(Math.round(scrollY)));
    });
    const poPrzewinieciu = async (s) => {
      let y = -1;
      for (let teraz = 0; teraz !== y; ) {
        y = teraz;
        await new Promise((r) => { setTimeout(r, 300); });
        teraz = await s.evaluate(() => Math.round(scrollY));
      }
      return s.evaluate(() => new Set(window.polozenia).size);
    };
    const naEkranie = (s, co) => wynik(s).locator(co).evaluate((e) => {
      const r = e.getBoundingClientRect();
      return r.top >= 0 && r.bottom <= innerHeight;
    });
    const dane = { kwota: '1234,56', data: '2026-11-18' };

    let s = await telefon(390, 844);
    await sledz(s);
    await policz(s, dane);
    const kroki = await poPrzewinieciu(s);
    await t.dowod('wynik-390', false);
    t.rowne('390×844: wynik widoczny po przeliczeniu', await naEkranie(s, '.big-result'), true);
    t.rowne('przewinięcie jest płynne', kroki > 1, true);

    s = await telefon(390, 844, { reducedMotion: 'reduce' });
    await sledz(s);
    await policz(s, dane);
    const skoki = await poPrzewinieciu(s);
    t.rowne('ograniczone animacje: wynik widoczny', await naEkranie(s, '.big-result'), true);
    t.rowne('ograniczone animacje: jeden skok', skoki, 1);

    s = await telefon(390, 844);
    await sledz(s);
    // Awaria sieci dopiero po wczytaniu listy walut.
    await s.route('https://api.nbp.pl/**', (trasa) => trasa.abort());
    await s.getByLabel('Kwota w walucie obcej').fill('10');
    await s.getByRole('button', { name: 'Przelicz na złote', exact: true }).click();
    await wynik(s).getByRole('alert').waitFor();
    await poPrzewinieciu(s);
    await t.dowod('blad-390', false);
    t.rowne('390×844: błąd pobierania kursu widoczny', await naEkranie(s, '[role="alert"]'), true);

    s = await telefon(390, 1500);
    await sledz(s);
    await policz(s, dane);
    await poPrzewinieciu(s);
    t.rowne('wynik już widoczny: strona stoi w miejscu', await s.evaluate(() => scrollY), 0);

    for (const szerokosc of [390, 360]) {
      s = await telefon(szerokosc, 800);
      await policz(s, dane);
      await s.getByRole('button', { name: /^Historia/ }).click();
      await t.dowod(`historia-${szerokosc}`);
      const poza = await s.evaluate(() => {
        const karta = document.querySelector('.kol-historia');
        const prawa = karta.getBoundingClientRect().right - parseFloat(getComputedStyle(karta).paddingRight);
        return [...karta.querySelectorAll('select, input, button')]
          .filter((e) => e.offsetParent && e.getBoundingClientRect().right > prawa + 0.5)
          .map((e) => `${e.localName} +${Math.round(e.getBoundingClientRect().right - prawa)} px`).join(', ');
      });
      t.rowne(`${szerokosc} px: nic w historii nie wystaje`, poza, '');
      t.rowne(`${szerokosc} px: strona nie szersza niż ekran`, await s.evaluate(() => document.documentElement.scrollWidth), szerokosc);
    }
  },

  async uklad(_, t) {
    // Trzy kolumny na laptopie i monitorze, dwie w węższym oknie.
    for (const [width, height] of [[1366, 768], [1920, 1080], [1000, 800]]) {
      const okno = `${width}×${height}`;
      const s = await t.karta({ viewport: { width, height } });
      const kwota = s.getByLabel('Kwota w walucie obcej');
      const data = s.getByLabel('Data zdarzenia gospodarczego');
      const przycisk = s.getByRole('button', { name: 'Przelicz na złote', exact: true });
      const polozenia = async () => (await Promise.all([kwota, data, przycisk].map((e) => e.boundingBox())))
        .map((b) => `${Math.round(b.x)},${Math.round(b.y)}`).join(' ');

      await kwota.fill('1234,56');
      await data.fill('2026-11-18');
      const przed = await polozenia();
      await t.dowod(`${width}-przed`, false);
      await policz(s, {});
      await t.dowod(`${width}-po`, false);
      t.rowne(`${okno}: pola i przycisk po przeliczeniu`, await polozenia(), przed);
      t.rowne(`${okno}: strona się nie przewinęła`, await s.evaluate(() => scrollY), 0);
      await kwota.fill('25');
      await wynik(s).getByRole('status').waitFor();
      t.rowne(`${okno}: pola i przycisk przy uwadze o zmianie`, await polozenia(), przed);
      const dol = await przycisk.boundingBox();
      t.rowne(`${okno}: cały przycisk na ekranie`, dol.y + dol.height <= height, true);
    }
  },

  async nieaktualny(s, t) {
    const UWAGA = 'Dane się zmieniły, przelicz ponownie';
    const uwaga = async () => czysty((await wynik(s).getByRole('status').allInnerTexts()).join(' '));
    // Krycie z przeglądarki, a nie klasa: ma być widać, że wynik jest wyszarzony.
    const krycie = () => wynik(s).locator('.big-result').evaluate((e) => getComputedStyle(e).opacity);
    const stary = async (co) => {
      t.rowne(`${co}: uwaga`, await uwaga(), UWAGA);
      // Poniżej 0,6 kwota w motywie jasnym ma kontrast gorszy niż 4,5:1, powyżej 0,7 wygląda na aktualną.
      const k = Number(await krycie());
      t.rowne(`${co}: wynik wyszarzony, ale czytelny (${k})`, k >= 0.6 && k <= 0.7, true);
      t.rowne(`${co}: kwota bez zmian`, await duzy(s), '44,03 zł');
    };
    const zwykly = async (co) => t.rowne(`${co}: zwykły wynik`, `${await uwaga()}${await krycie()}`, '1');
    const kwota = s.getByLabel('Kwota w walucie obcej');
    const data = s.getByLabel('Data zdarzenia gospodarczego');

    await kwota.pressSequentially('10');
    await policz(s, { data: '2026-11-18' });
    t.rowne('pole po przeliczeniu', await kwota.inputValue(), '10,00');
    await zwykly('10 przepisane na 10,00');

    await kwota.fill('25');
    await t.dowod('zmieniona-kwota');
    await stary('kwota');
    const gora = async (co) => (await wynik(s).locator(co).boundingBox()).y;
    t.rowne('uwaga stoi nad wynikiem', (await gora('[role="status"]')) < (await gora('.big-result')), true);
    await kwota.fill('10');
    await zwykly('kwota przywrócona');

    await zrodlo(s, 'USD', 'USD');
    await stary('waluta');
    await zrodlo(s, 'EUR', 'EUR');
    await zwykly('waluta przywrócona');

    await cel(s, 'USD', 'USD');
    await stary('waluta docelowa');
    await cel(s, 'PLN', 'PLN');
    await zwykly('waluta docelowa przywrócona');

    await data.fill('2026-11-17');
    await stary('data');
    await data.fill('2026-11-18');
    await zwykly('data przywrócona');

    const licznik = async () => czysty(await s.locator('.pasek__licznik').innerText());
    t.rowne('zmiany bez przeliczenia nie trafiają do historii', await licznik(), '1');
    await policz(s, { kwota: '25' });
    await t.dowod('po-ponownym-przeliczeniu');
    await zwykly('po ponownym przeliczeniu');
    t.rowne('nowy wynik', await duzy(s), '110,08 zł');
    t.rowne('nowe przeliczenie w historii', await licznik(), '2');
  },

  async panel(s, t) {
    await cel(s, 'USD', 'USD');
    await policz(s, { kwota: '1234,56', data: '2026-11-18' });
    t.rowne('wskazówka o różnicach kursowych', czysty(await wynik(s).locator('ul.notes li').last().innerText()),
      'Różnice kursowe rozliczysz przy zapłacie: przy wymianie waluty według kursu faktycznie zastosowanego przez bank, '
      + 'w pozostałych przypadkach według kursu średniego NBP z ostatniego dnia roboczego poprzedzającego dzień zapłaty.');
    // Trzy, dwie i jedna kolumna: każda układa kartę wyniku inaczej.
    for (const szerokosc of [1920, 1440, 1000, 700]) {
      await s.setViewportSize({ width: szerokosc, height: 1000 });
      const lista = await wynik(s).locator('ul.notes').boundingBox();
      const linia = await wynik(s).locator('details.legal-box').boundingBox();
      const odstep = Math.round(linia.y - lista.y - lista.height);
      await t.dowod(`szerokosc-${szerokosc}`);
      t.rowne(`${szerokosc} px: odstęp nad „Podstawą prawną” (${odstep} px)`, odstep >= 16, true);
    }
  },

  async kopiowanie(s, t) {
    const przycisk = wynik(s).getByRole('button', { name: /^(Kopiuj opis|Skopiowano)$/ });
    const schowek = () => s.evaluate(() => navigator.clipboard.readText());
    const ksiegi = async () => czysty((await wynik(s).locator('.big-result__ksiegi').allInnerTexts()).join(' '));

    await policz(s, { kwota: '1234,56', data: '2026-11-12' });
    t.rowne('na złote: bez linii „do ksiąg”', await ksiegi(), '');
    await cel(s, 'VND', 'VND');
    t.rowne('nieaktualny wynik: kopiowanie zablokowane', await przycisk.isDisabled(), true);
    await policz(s, {});
    t.rowne('na VND: kwota do ksiąg w zielonym polu', await ksiegi(), '5419,10 zł do ksiąg');

    await przycisk.click();
    // Zapis do schowka jest asynchroniczny; brak potwierdzenia przerwie przebieg.
    await wynik(s).getByRole('button', { name: 'Skopiowano' }).waitFor();
    t.rowne('potwierdzenie', await przycisk.innerText(), 'Skopiowano');
    await t.dowod('skopiowano');
    const zWyniku = await schowek();
    t.rowne('skopiowany opis', czysty(zWyniku), '1234,56 EUR po kursie 4,3895 zł = 5419,10 zł; '
      + '5419,10 zł ÷ 0,00015248 zł = 35 539 742,92 VND; '
      + 'tabele 219/A/NBP/2026 z 10.11.2026 oraz 045/B/NBP/2026 z 10.11.2026; zdarzenie gospodarcze 12.11.2026');
    await s.clock.fastForward(2500);
    t.rowne('potwierdzenie znika', await przycisk.innerText(), 'Kopiuj opis');

    // Odmowa przeglądarki, np. przez politykę firmową.
    const odmow = () => s.evaluate(() => {
      navigator.clipboard.writeText = () => Promise.reject(new DOMException('denied', 'NotAllowedError'));
    });
    await odmow();
    await przycisk.click();
    t.rowne('odmowa przy wyniku: komunikat', await wynik(s).getByRole('alert').innerText(), 'Nie udało się skopiować.');
    await t.dowod('odmowa-wynik');

    await s.reload();
    await s.getByRole('button', { name: /^Historia/ }).click();
    const wiersz0 = s.locator('table.historia tbody tr').first();
    await s.evaluate(() => navigator.clipboard.writeText(''));
    await wiersz0.getByRole('button', { name: 'Kopiuj opis' }).click();
    await wiersz0.getByRole('button', { name: 'Skopiowano' }).waitFor();
    t.rowne('historia kopiuje dokładnie to samo', (await schowek()) === zWyniku, true);
    await odmow();
    await wiersz0.getByRole('button', { name: /^(Kopiuj opis|Skopiowano)$/ }).click();
    t.rowne('odmowa w historii: komunikat', await wiersz0.getByRole('alert').innerText(), 'Nie udało się skopiować.');
    await t.dowod('odmowa-historia');
  },

  async cofanie(_, t) {
    const kwoty = async (s) => (await s.locator('table.historia td[data-etykieta="Kwota"]').allInnerTexts())
      .map((k) => czysty(k).replace(/^KWOTA /i, '').split(',')[0]).join(' ');
    const usun = (s, nr) => s.locator('table.historia tbody tr').nth(nr).getByRole('button', { name: /^Usuń/ });
    const cofnij = (s) => s.getByRole('button', { name: 'Cofnij', exact: true });
    const historia = (s) => s.getByRole('button', { name: /^Historia/ }).click();
    const przygotuj = async (s, ile) => {
      await s.getByLabel('Data zdarzenia gospodarczego').fill('2026-11-12');
      for (let i = 1; i <= ile; i += 1) await policz(s, { kwota: String(i) });
      await historia(s);
    };

    // Telefon z listą dłuższą niż ekran.
    let s = await t.karta({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    await przygotuj(s, 8);
    const kopiujB = await s.locator('table.historia tbody tr').nth(0).getByRole('button', { name: 'Kopiuj opis' }).boundingBox();
    const usunB = await usun(s, 0).boundingBox();
    t.rowne(`telefon: przyciski ${kopiujB.height} i ${usunB.height} px wysokości`, Math.min(kopiujB.height, usunB.height) >= 44, true);
    const odstep = Math.round(usunB.x - kopiujB.x - kopiujB.width);
    t.rowne(`telefon: odstęp ${odstep} px`, odstep >= 12, true);
    await usun(s, 6).tap();
    t.rowne('komunikat', czysty(await s.locator('.cofnij').innerText()), 'Usunięto. Cofnij');
    const ramka = await s.locator('.cofnij').boundingBox();
    t.rowne('komunikat na ekranie przy przewiniętej liście',
      (await s.evaluate(() => scrollY)) > 0 && ramka.y >= 0 && ramka.y + ramka.height <= 844 && ramka.x >= 0 && ramka.x + ramka.width <= 390, true);
    await t.dowod('telefon-usunieto', false);
    t.rowne('wpis zniknął', await kwoty(s), '8 7 6 5 4 3 1');
    await cofnij(s).tap();
    t.rowne('wpis wrócił na swoje miejsce', await kwoty(s), '8 7 6 5 4 3 2 1');
    await s.reload();
    await historia(s);
    t.rowne('także po odświeżeniu', await kwoty(s), '8 7 6 5 4 3 2 1');

    // Komputer, sama klawiatura.
    s = await t.karta({});
    await przygotuj(s, 4);
    await usun(s, 1).focus();
    await s.keyboard.press('Enter');
    t.rowne('klawiatura: fokus na „Cofnij”', await cofnij(s).evaluate((e) => e === document.activeElement), true);
    await t.dowod('komputer-usunieto', false);
    await s.keyboard.press('Enter');
    t.rowne('klawiatura: wpis wrócił', await kwoty(s), '4 3 2 1');
    t.rowne('klawiatura: fokus na przywróconym wpisie', await usun(s, 1).evaluate((e) => e === document.activeElement), true);

    // Podwójne kliknięcie: drugi raz trafia już w następny wiersz.
    const cel = await usun(s, 0).boundingBox();
    await s.mouse.dblclick(cel.x + cel.width / 2, cel.y + cel.height / 2, { delay: 40 });
    t.rowne('podwójne kliknięcie usuwa jeden wpis', await kwoty(s), '3 2 1');
    await s.clock.fastForward(5000);
    await usun(s, 0).click();
    await s.clock.fastForward(5000);
    t.rowne('kolejne usunięcie zastępuje komunikat', await s.locator('.cofnij').count(), 1);
    // Nowe przeliczenie w międzyczasie.
    await s.getByRole('button', { name: 'Przelicz', exact: true }).click();
    await policz(s, { kwota: '50' });
    await cofnij(s).click();
    await historia(s);
    t.rowne('cofnięcie zostawia nowy wpis', await kwoty(s), '50 3 2 1');
    await usun(s, 0).click();
    await s.clock.fastForward(8500);
    t.rowne('po 8 sekundach komunikat znika', await s.locator('.cofnij').count(), 0);
    t.rowne('a wpis zostaje usunięty', await kwoty(s), '3 2 1');
  },

  async historia(s, t) {
    await policz(s, { kwota: '1234,56', data: '2026-11-12' });
    await policz(s, {});
    await policz(s, { kwota: '62', data: '2026-11-09' });
    await s.getByRole('button', { name: /^Historia/ }).click();
    const wiersze = s.locator('table.historia tbody tr');
    await t.dowod('dwa-wpisy');
    t.rowne('powtórka nie dubluje wpisu', await wiersze.count(), 2);
    const swiateczny = czysty(await wiersze.nth(1).innerText());
    t.zawiera('wpis niesie komplet danych', swiateczny,
      '12.11.2026 1234,56 EUR 4,3895 zł 219/A/NBP/2026 z 10.11.2026 5419,10 zł');
    await s.reload();
    await s.getByRole('button', { name: /^Historia/ }).click();
    t.rowne('wpisy zostają po odświeżeniu', await wiersze.count(), 2);
    await s.getByRole('button', { name: 'Usuń przeliczenie z 09.11.2026' }).click();
    await s.reload();
    await s.getByRole('button', { name: /^Historia/ }).click();
    await t.dowod('po-usunieciu');
    t.rowne('usunięcie jest trwałe', await wiersze.count(), 1);
  },
};

/* ---------- polecenia ---------- */

async function przebieg(srodowisko, nazwa, katalog) {
  const zapis = { przebieg: nazwa, sprawdzenia: [], zapytania: [], klopoty: [] };
  const dir = path.join(katalog, nazwa);
  mkdirSync(dir, { recursive: true });
  let strona;
  let nr = 0;
  const wpisz = (opis, ok, jest, oczekiwane) => {
    zapis.sprawdzenia.push({ opis, ok, jest, oczekiwane });
    console.log(`  ${ok ? 'OK  ' : 'BŁĄD'} ${opis}: ${jest === '' ? '(pusto)' : jest}${ok ? '' : `  — miało być: ${oczekiwane || '(pusto)'}`}`);
  };
  const t = {
    rowne: (opis, jest, ma) => wpisz(opis, jest === ma, jest, ma),
    zawiera: (opis, jest, ma) => wpisz(opis, jest.includes(ma), jest, ma),
    /** Nowa czysta karta o innym ekranie albo ustawieniach; kolejne dowody są z niej. */
    karta: async (opcje) => {
      await strona.context().close();
      strona = await nowaKarta(srodowisko, zapis, opcje);
      return strona;
    },
    plik: (nazwa) => path.join(dir, nazwa),
    dowod: async (co, cala = true) => {
      const plik = path.join(dir, `${String((nr += 1)).padStart(2, '0')}-${co}`);
      await strona.screenshot({ path: `${plik}.png`, fullPage: cala });
      writeFileSync(`${plik}.aria.txt`, await strona.locator('body').ariaSnapshot());
    },
  };
  console.log(nazwa);
  try {
    strona = await nowaKarta(srodowisko, zapis);
    await PRZEBIEGI[nazwa](strona, t);
  } catch (e) {
    zapis.klopoty.push(e.message);
    if (strona) await t.dowod('przerwane').catch(() => {});
  } finally {
    await strona?.context().close();
  }
  for (const k of zapis.klopoty) console.log(`  BŁĄD ${k}`);
  writeFileSync(path.join(dir, 'wynik.json'), JSON.stringify(zapis, null, 2));
  return zapis.klopoty.length === 0 && zapis.sprawdzenia.length > 0 && zapis.sprawdzenia.every((x) => x.ok);
}

const git = (...a) => execFileSync('git', ['-C', REPO, ...a], { encoding: 'utf8' }).trim();

async function doctor(srodowisko) {
  const zapis = { zapytania: [], klopoty: [] };
  const strona = await nowaKarta(srodowisko, zapis);
  const naglowek = await strona.getByRole('heading', { level: 1 }).innerText();
  await strona.context().close();
  const zmiany = git('status', '--porcelain') ? ' + niezapisane zmiany' : '';
  console.log(`adres      ${srodowisko.adres} (własny serwer tego przebiegu)`);
  console.log(`wersja     ${git('rev-parse', '--short', 'HEAD')} (${git('branch', '--show-current')})${zmiany}`);
  console.log(`aplikacja  ${naglowek}, lista walut wczytana`);
  console.log(`kursy      ${naZywo ? 'api.nbp.pl na żywo' : 'nagranie nbp-nagranie.json'}`);
  for (const k of zapis.klopoty) console.log(`BŁĄD ${k}`);
  return naglowek === 'Kalkulator walut' && zapis.klopoty.length === 0;
}

const nazwy = wskazane.includes('all') ? Object.keys(PRZEBIEGI) : wskazane;
const nieznane = nazwy.filter((n) => !Object.hasOwn(PRZEBIEGI, n));
if (!(polecenie === 'doctor' || (polecenie === 'drive' && nazwy.length > 0)) || nieznane.length > 0) {
  console.error(`Użycie: verify.mjs doctor | drive <all|${Object.keys(PRZEBIEGI).join('|')}> [--live]`);
  process.exit(2);
}

const srodowisko = await uruchom();
try {
  let ok = await doctor(srodowisko);
  if (ok && polecenie === 'drive') {
    // Port w nazwie rozdziela przebiegi uruchomione w tej samej chwili.
    const znacznik = `${new Date().toISOString().slice(0, 19).replace(/:/g, '-')}-${new URL(srodowisko.adres).port}`;
    const katalog = process.env.DOWODY ?? path.join(tmpdir(), 'dowody-kalkulator-walut', znacznik);
    for (const n of nazwy) ok = (await przebieg(srodowisko, n, katalog)) && ok;
    console.log(`dowody     ${katalog}`);
  }
  console.log(ok ? 'WYNIK: OK' : 'WYNIK: BŁĄD');
  process.exitCode = ok ? 0 : 1;
} finally {
  await srodowisko.zamknij();
}
