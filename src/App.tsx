import { useCallback, useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { CurrencyPicker } from './components/CurrencyPicker';
import { Logo } from './components/Logo';
import { EkranHistorii } from './components/EkranHistorii';
import { EkranPierwszegoHasla } from './components/EkranPierwszegoHasla';
import { EkranUzytkownikow } from './components/EkranUzytkownikow';
import { OknoKonta } from './components/OknoKonta';
import { PanelUstawien } from './components/PanelUstawien';
import { PasekNawigacji, type Ekran } from './components/PasekNawigacji';
import { NumberField } from './components/fields';
import { PoleDaty } from './components/PoleDaty';
import { KomunikatCofnij } from './components/KomunikatCofnij';
import { KartaWykresu } from './components/KartaWykresu';
import { ResultPanel } from './components/ResultPanel';
import { WalutaDocelowa } from './components/WalutaDocelowa';
import { TitleBar } from './components/TitleBar';
import { przelicz, ZLOTY } from './domain/convert';
import { dzisiaj } from './domain/dates';
import { podpowiedzKursu } from './domain/kalendarz';
import * as historiaDomena from './domain/historia';
import { kwotaPoZmianieWaluty, parseAmount } from './domain/money';
import { pobierzWaluty } from './domain/nbp';
import { BladSesji, pobierzJa, type Konto } from './domain/konta';
import { zalogowanyJako } from './domain/sesja';
import { wczytaj, zapisz, zastosuj, type Ustawienia } from './domain/ustawienia';
import type { Przeliczenie, Waluta } from './domain/types';

/** Przewija do kolumny wyniku, ale tylko gdy kwoty albo błędu nie widać w całości. */
function pokazWynik(kolumna: HTMLElement) {
  const ramka = kolumna.querySelector('.big-result, [role="alert"]')?.getBoundingClientRect();
  if (!ramka || (ramka.top >= 0 && ramka.bottom <= window.innerHeight)) return;
  const bezAnimacji = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  kolumna.scrollIntoView({ behavior: bezAnimacji ? 'auto' : 'smooth', block: 'start' });
}

export default function App() {
  const [waluty, setWaluty] = useState<Waluta[]>([]);
  const [bladWalut, setBladWalut] = useState<string | null>(null);
  const [kod, setKod] = useState('EUR');
  const [kodDocelowy, setKodDocelowy] = useState(ZLOTY);
  // Tekst, a nie liczba: czy 10,005 jest poprawne, zależy od wybranej waluty.
  const [wpisanaKwota, setWpisanaKwota] = useState('');
  const kwota = parseAmount(wpisanaKwota, kod);
  const [data, setData] = useState(() => dzisiaj());

  const [ustawienia, setUstawienia] = useState<Ustawienia>(wczytaj);
  const [panelOtwarty, setPanelOtwarty] = useState(false);

  const [ekran, setEkran] = useState<Ekran>('kalkulator');

  // Kto jest zalogowany: identyfikator od razu z ciasteczka (od niego zależy,
  // czyją historię wczytać), reszta — imię, uprawnienia — z serwera.
  const [login] = useState(() => zalogowanyJako(document.cookie));
  const [konto, setKonto] = useState<Konto | null>(null);
  const [oknoKonta, setOknoKonta] = useState(false);
  const kluczHistorii = historiaDomena.kluczHistorii(login);
  const [historia, setHistoria] = useState(() => {
    historiaDomena.przejmijWspolna(login);
    return historiaDomena.wczytaj(kluczHistorii);
  });

  // Ostatnio usunięty wpis i ten, który stał za nim — dopóki można cofnąć.
  const [usuniety, setUsuniety] = useState<{ wpis: historiaDomena.Wpis; nastepny: number | null } | null>(null);
  const chwilaUsuniecia = useRef(-Infinity);

  const doLogowania = useCallback(() => window.location.assign('/logowanie.html'), []);

  useEffect(() => {
    if (!login) return;
    let aktualne = true;
    pobierzJa()
      .then((k) => aktualne && setKonto(k))
      .catch((e: unknown) => {
        if (e instanceof BladSesji) doLogowania();
      });
    return () => {
      aktualne = false;
    };
  }, [login, doLogowania]);

  const [wynik, setWynik] = useState<Przeliczenie | null>(null);
  const [blad, setBlad] = useState<string | null>(null);
  const [liczenie, setLiczenie] = useState(false);

  // Na telefonie wynik i błąd lądują pod formularzem, poza ekranem — wyglądało
  // to, jakby przycisk nie zadziałał. Licznik, a nie sam wynik, bo kolejny błąd
  // o tej samej treści też trzeba pokazać.
  const kolWynik = useRef<HTMLDivElement>(null);
  const [policzono, setPoliczono] = useState(0);
  useEffect(() => {
    if (policzono > 0 && kolWynik.current) pokazWynik(kolWynik.current);
  }, [policzono]);

  // Ustawienia przenosimy do zmiennych CSS i nasłuchujemy zmiany motywu systemu,
  // bo przy wyborze „jak w systemie" paleta musi za nim podążać.
  useEffect(() => {
    const pytanie = window.matchMedia('(prefers-color-scheme: dark)');
    const nanieś = () => zastosuj(ustawienia, document.documentElement, pytanie.matches);
    nanieś();
    zapisz(ustawienia);
    pytanie.addEventListener('change', nanieś);
    return () => pytanie.removeEventListener('change', nanieś);
  }, [ustawienia]);

  useEffect(() => {
    let aktualne = true;
    pobierzWaluty()
      .then((lista) => aktualne && setWaluty(lista))
      .catch((e: Error) => aktualne && setBladWalut(e.message));
    return () => {
      aktualne = false;
    };
  }, []);

  // Ta sama waluta po obu stronach nie ma sensu — cel wraca wtedy do złotego.
  useEffect(() => {
    if (kodDocelowy === kod) setKodDocelowy(ZLOTY);
  }, [kod, kodDocelowy]);

  function zmienWalute(nowa: string) {
    setWpisanaKwota(kwotaPoZmianieWaluty(wpisanaKwota, kod, nowa));
    setKod(nowa);
  }

  const gotowe = kwota > 0 && kod.trim().length === 3 && data !== '';

  // Porównujemy liczby i kody, a nie tekst z pola: 10 i 10,00 to ta sama kwota.
  const nieaktualny =
    wynik !== null &&
    (kwota !== wynik.kwota ||
      kod.trim() !== wynik.kurs.kod ||
      kodDocelowy !== (wynik.kursDocelowy?.kod ?? ZLOTY) ||
      data !== wynik.dataZdarzenia);

  async function policz() {
    setLiczenie(true);
    setBlad(null);
    try {
      const policzone = await przelicz(kwota, kod.trim().toUpperCase(), data, kodDocelowy);
      setWynik(policzone);
      // Zapis od razu po udanym przeliczeniu — historia jest przydatna tylko
      // wtedy, gdy jest kompletna, a osobny przycisk łatwo pominąć.
      setHistoria((poprzednia) => {
        const nowa = historiaDomena.dopisz(poprzednia, policzone);
        if (nowa !== poprzednia) historiaDomena.zapisz(nowa, kluczHistorii);
        return nowa;
      });
    } catch (e) {
      setWynik(null);
      setBlad(e instanceof Error ? e.message : 'Nie udało się pobrać kursu.');
    } finally {
      setPoliczono((n) => n + 1);
      setLiczenie(false);
    }
  }

  function usunZHistorii(id: number) {
    // Po usunięciu następny wiersz podjeżdża pod kursor, więc podwójne kliknięcie
    // kasowało dwa wpisy, a cofnąć dało się tylko drugi.
    if (performance.now() - chwilaUsuniecia.current < 500) return;
    chwilaUsuniecia.current = performance.now();
    const i = historia.findIndex((w) => w.id === id);
    if (historia[i]) setUsuniety({ wpis: historia[i], nastepny: historia[i + 1]?.id ?? null });
    setHistoria((poprzednia) => {
      const nowa = historiaDomena.usun(poprzednia, id);
      historiaDomena.zapisz(nowa, kluczHistorii);
      return nowa;
    });
  }

  function cofnijUsuniecie() {
    if (!usuniety) return;
    const { wpis, nastepny } = usuniety;
    chwilaUsuniecia.current = -Infinity;
    // Od razu, żeby fokus miał już wiersz, na który wraca.
    flushSync(() => {
      setHistoria((poprzednia) => {
        const nowa = historiaDomena.przywroc(poprzednia, wpis, nastepny);
        historiaDomena.zapisz(nowa, kluczHistorii);
        return nowa;
      });
      setUsuniety(null);
    });
    // Wiersza może nie być, gdy ukrywa go filtr — wtedy fokus bierze nagłówek.
    (document.querySelector<HTMLElement>(`[data-wpis="${wpis.id}"] .link--ostrzegawczy`) ??
      document.querySelector<HTMLElement>('.kol-historia h2'))?.focus();
  }

  function wyczyscHistorie() {
    setUsuniety(null);
    historiaDomena.wyczysc(kluczHistorii);
    setHistoria([]);
  }

  return (
    <>
      <TitleBar />
      <PasekNawigacji
        ekran={ekran}
        onZmiana={setEkran}
        ile={historia.length}
        konto={konto ?? (login ? { login, admin: false } : null)}
        onKonto={() => setOknoKonta(true)}
      />
      <div className="page">
        <header className="page-header">
          <Logo size={64} className="page-header__mark" />
          <h1>Kalkulator walut</h1>
          <span className="page-header__sub">Kursy średnie NBP</span>
          <button
            type="button"
            className="zebatka"
            onClick={() => setPanelOtwarty(true)}
            aria-label="Ustawienia wyglądu"
            title="Ustawienia wyglądu"
          >
            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                 strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="12" cy="12" r="3" />
              <path d="M19.4 15a1.7 1.7 0 0 0 .33 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-1.87-.33 1.7 1.7 0 0 0-1 1.55V21a2 2 0 1 1-4 0v-.09A1.7 1.7 0 0 0 8.9 19.3a1.7 1.7 0 0 0-1.87.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.7 1.7 0 0 0 4.53 15a1.7 1.7 0 0 0-1.55-1H3a2 2 0 1 1 0-4h.09A1.7 1.7 0 0 0 4.7 8.9a1.7 1.7 0 0 0-.33-1.87l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.7 1.7 0 0 0 9 4.53 1.7 1.7 0 0 0 10 2.98V3a2 2 0 1 1 4 0v.09a1.7 1.7 0 0 0 1 1.55 1.7 1.7 0 0 0 1.87-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.7 1.7 0 0 0-.33 1.87V10a1.7 1.7 0 0 0 1.55 1H21a2 2 0 1 1 0 4h-.09a1.7 1.7 0 0 0-1.55 1z" />
            </svg>
          </button>
        </header>

        <PanelUstawien
          otwarty={panelOtwarty}
          ustawienia={ustawienia}
          onZmiana={setUstawienia}
          onZamknij={() => setPanelOtwarty(false)}
        />

        {konto ? (
          <OknoKonta
            otwarty={oknoKonta}
            konto={konto}
            onZmianaKonta={setKonto}
            onZamknij={() => setOknoKonta(false)}
          />
        ) : null}

        {konto?.wymagaZmiany ? (
          <EkranPierwszegoHasla konto={konto} onZmieniono={setKonto} />
        ) : ekran === 'uzytkownicy' && konto?.admin ? (
          <EkranUzytkownikow ja={konto} onBladSesji={doLogowania} />
        ) : ekran === 'historia' ? (
          <EkranHistorii
            historia={historia}
            onUsun={usunZHistorii}
            onWyczysc={wyczyscHistorie}
            onPowrot={() => setEkran('kalkulator')}
          />
        ) : (
        <div className="layout">
          <div className="kol-formularz">
        <section className="card">
          <h2>Transakcja</h2>

          <NumberField
            label="Kwota w walucie obcej"
            value={wpisanaKwota}
            onChange={setWpisanaKwota}
            waluta={kod}
          />

          {waluty.length > 0 ? (
            <CurrencyPicker waluty={waluty} wybrany={kod} onWybor={zmienWalute} />
          ) : (
            <label className="field">
              <span className="field-label">Waluta</span>
              <input
                type="text"
                value={kod}
                maxLength={3}
                placeholder="EUR"
                onChange={(e) => zmienWalute(e.target.value.toUpperCase())}
              />
              <span className="field-hint">
                {bladWalut
                  ? 'Lista walut niedostępna — wpisz trzyliterowy kod ręcznie.'
                  : 'Pobieranie listy walut z NBP…'}
              </span>
            </label>
          )}

          <WalutaDocelowa
            waluty={waluty}
            pomin={kod}
            wybrany={kodDocelowy}
            onWybor={setKodDocelowy}
            hint={
              kodDocelowy === ZLOTY
                ? 'Wynik w złotych, tak jak wymaga tego dowód księgowy.'
                : `Przeliczenie ${kod} na ${kodDocelowy} prowadzi przez złotego — tak ogłasza kursy NBP i tego wymaga art. 11a ust. 2 ustawy o PIT.`
            }
          />

          <PoleDaty
            label="Data zdarzenia gospodarczego"
            value={data}
            max={dzisiaj()}
            onChange={setData}
            hint={data ? podpowiedzKursu(data) : undefined}
          />

          <button type="button" className="primary" disabled={!gotowe || liczenie} onClick={policz}>
            {liczenie
              ? 'Pobieranie kursu z NBP…'
              : `Przelicz na ${kodDocelowy === ZLOTY ? 'złote' : kodDocelowy}`}
          </button>
        </section>
          </div>

          <div className="kol-wynik results" ref={kolWynik}>
            {blad ? (
              <section className="card">
                <p className="error" role="alert">
                  {blad}
                </p>
              </section>
            ) : wynik ? (
              <ResultPanel wynik={wynik} nieaktualny={nieaktualny} />
            ) : (
              <section className="card">
                <h2>Wynik przeliczenia</h2>
                <p className="placeholder">
                  Wpisz kwotę, wskaż walutę i datę, a następnie kliknij „Przelicz na złote”.
                </p>
              </section>
            )}
          </div>

          {/* Wykres w osobnej kolumnie, a nie pod wynikiem: inaczej strona rośnie
              na dwa ekrany i trzeba przewijać, żeby go w ogóle zobaczyć. */}
          <div className="kol-wykres">
            {wynik ? (
              <KartaWykresu
                kod={wynik.kurs.kod}
                doDnia={wynik.dataWymagana}
                dataKsiegowania={wynik.kurs.dataTabeli}
              />
            ) : (
              <section className="card">
                <h2>Kurs w czasie</h2>
                <p className="placeholder">
                  Po przeliczeniu pojawi się tu przebieg kursu z ostatnich miesięcy.
                </p>
              </section>
            )}
          </div>
        </div>
        )}

      </div>

      {/* Stały pojemnik: czytnik ekranu ogłasza tylko zmiany w obszarze, który już był. */}
      <div role="status">
        {usuniety ? (
          <KomunikatCofnij
            key={usuniety.wpis.id}
            onCofnij={cofnijUsuniecie}
            onKoniec={() => setUsuniety(null)}
          />
        ) : null}
      </div>
    </>
  );
}
