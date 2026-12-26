import { poPolsku, type DataIso } from '../domain/dates';
import { formatAmount, formatKurs, formatPln } from '../domain/money';
import type { Kurs, Przeliczenie } from '../domain/types';
import { PrzyciskKopiuj } from './PrzyciskKopiuj';

/**
 * Kurs krzyżowy podajemy w cyfrach znaczących, nie w miejscach po przecinku.
 *
 * Miejsca po przecinku sprawdzają się źle przy obu krańcach: dla kursu koło
 * jedności dawały ścianę zer i cyfr, a dla walut o małej wartości jednostkowej
 * ucinały wynik do zera. Osiem cyfr znaczących wystarcza, żeby pomnożenie
 * kwoty przez ten kurs odtworzyło wynik, i czyta się w obu przypadkach.
 */
const formatKrzyzowego = new Intl.NumberFormat('pl-PL', { maximumSignificantDigits: 8 });

/**
 * Każda waluta ma własne zdanie: przy przeliczeniu przez złotego tabele bywają
 * z różnych dni i starsza może być tylko jedna z nich.
 */
function uwagaOStarszejTabeli(k: Kurs, dataWymagana: DataIso): string {
  return k.tabela === 'B'
    ? `Tabela B jest ogłaszana raz w tygodniu, zwykle w środy. Ostatni kurs ${k.kod} do ${poPolsku(dataWymagana)} włącznie pochodzi z ${poPolsku(k.dataTabeli)} i to on obowiązuje.`
    : `W dniu ${poPolsku(dataWymagana)} NBP nie ogłosił tabeli A, choć był to dzień roboczy. Zastosowano kurs ${k.kod} z ${poPolsku(k.dataTabeli)}.`;
}

interface Props {
  wynik: Przeliczenie;
  /** Formularz ma już inne dane niż te, z których policzono wynik. */
  nieaktualny?: boolean;
}

export function ResultPanel({ wynik, nieaktualny = false }: Props) {
  const { kurs, kursDocelowy } = wynik;
  const przezZlotego = kursDocelowy !== null;

  return (
    <section className={nieaktualny ? 'card card--nieaktualna' : 'card'}>
      {nieaktualny ? (
        <p className="uwaga-nieaktualny" role="status">
          Dane się zmieniły, przelicz ponownie
        </p>
      ) : null}
      <h2>Wynik przeliczenia</h2>

      <div className="big-result">
        <span className="big-result__value">
          {przezZlotego
            ? `${formatAmount(wynik.wynikDocelowy!, kursDocelowy.kod)} ${kursDocelowy.kod}`
            : formatPln(wynik.wynikPln)}
        </span>
        {przezZlotego ? (
          <span className="big-result__ksiegi">{formatPln(wynik.wynikPln)} do ksiąg</span>
        ) : null}
        <span className="big-result__label">
          za {formatAmount(wynik.kwota, kurs.kod)} {kurs.kod}
        </span>
      </div>

      <div className="wynik-akcje">
        <PrzyciskKopiuj przeliczenie={wynik} className="przycisk-drugi" disabled={nieaktualny} />
      </div>

      <table className="figures">
        <tbody>
          <tr>
            <th scope="row">
              Kurs {kurs.kod}
              <span className={`pill pill--${kurs.tabela.toLowerCase()}`}>{kurs.numerTabeli}</span>
              <span className="row-note">tabela z {poPolsku(kurs.dataTabeli)}</span>
            </th>
            <td>{formatKurs(kurs.kurs)} zł</td>
          </tr>

          {przezZlotego ? (
            <>
              <tr className="row-total">
                <th scope="row">
                  Wartość w złotych
                  <span className="row-note">ta kwota trafia do ksiąg</span>
                </th>
                <td>{formatPln(wynik.wynikPln)}</td>
              </tr>
              <tr>
                <th scope="row">
                  Kurs {kursDocelowy.kod}
                  <span className={`pill pill--${kursDocelowy.tabela.toLowerCase()}`}>
                    {kursDocelowy.numerTabeli}
                  </span>
                  <span className="row-note">tabela z {poPolsku(kursDocelowy.dataTabeli)}</span>
                </th>
                <td>{formatKurs(kursDocelowy.kurs)} zł</td>
              </tr>
              <tr>
                <th scope="row">
                  Kurs krzyżowy
                  <span className="row-note">
                    {kurs.kod} na {kursDocelowy.kod}, wyliczony przez złotego
                  </span>
                </th>
                <td>{formatKrzyzowego.format(wynik.kursKrzyzowy!)}</td>
              </tr>
            </>
          ) : null}
          <tr>
            <th scope="row">Data zdarzenia gospodarczego</th>
            <td>{poPolsku(wynik.dataZdarzenia)}</td>
          </tr>
          <tr>
            <th scope="row">
              Wymagany dzień kursu
              <span className="row-note">ostatni dzień roboczy przed zdarzeniem</span>
            </th>
            <td>{poPolsku(wynik.dataWymagana)}</td>
          </tr>
          <tr className="row-total">
            <th scope="row">{przezZlotego ? `Kwota w ${kursDocelowy.kod}` : 'Kwota w złotych'}</th>
            <td>
              {przezZlotego
                ? `${formatAmount(wynik.wynikDocelowy!, kursDocelowy.kod)} ${kursDocelowy.kod}`
                : formatPln(wynik.wynikPln)}
            </td>
          </tr>
        </tbody>
      </table>

      {[kurs, kursDocelowy].map((k) =>
        k && k.dataTabeli < wynik.dataWymagana ? (
          <p key={k.kod} className="warning" style={{ marginTop: 14 }}>
            {uwagaOStarszejTabeli(k, wynik.dataWymagana)}
          </p>
        ) : null,
      )}

      <h3 className="subhead">Jak to zaksięgować</h3>
      <ul className="notes">
        <li>
          Do księgowania przyjmij <strong>{formatPln(wynik.wynikPln)}</strong> jako równowartość{' '}
          {formatAmount(wynik.kwota, kurs.kod)} {kurs.kod}.
        </li>
        <li>
          Na dowodzie opisz kurs: {formatKurs(kurs.kurs)} zł za 1 {kurs.kod}, tabela{' '}
          {kurs.numerTabeli} z {poPolsku(kurs.dataTabeli)}.
        </li>
        {przezZlotego ? (
          <li>
            Przeliczenie na {kursDocelowy.kod} prowadzi przez złotego: {formatPln(wynik.wynikPln)}{' '}
            podzielone przez {formatKurs(kursDocelowy.kurs)} zł daje{' '}
            <strong>
              {formatAmount(wynik.wynikDocelowy!, kursDocelowy.kod)} {kursDocelowy.kod}
            </strong>
            .{' '}
            {kurs.numerTabeli === kursDocelowy.numerTabeli
              ? `Obie waluty pochodzą z tej samej tabeli ${kurs.numerTabeli}.`
              : `Opisz obie tabele — ${kurs.numerTabeli} oraz ${kursDocelowy.numerTabeli}.`}
          </li>
        ) : null}
        <li>
          Różnice kursowe rozliczysz przy zapłacie: przy wymianie waluty według kursu faktycznie
          zastosowanego przez bank, w pozostałych przypadkach według kursu średniego NBP z ostatniego
          dnia roboczego poprzedzającego dzień zapłaty.
        </li>
      </ul>

      <details className="legal-box">
        <summary>Podstawa prawna</summary>
        <ul className="legal">
        <li>
          art. 11a ust. 2 ustawy o PIT oraz art. 15 ust. 1 ustawy o CIT — przeliczenie według kursu
          średniego NBP z ostatniego dnia roboczego poprzedzającego dzień poniesienia kosztu
        </li>
        <li>
          art. 31a ust. 1 ustawy o VAT — ten sam kurs stosuje się do podstawy opodatkowania
          wyrażonej w walucie obcej
          </li>
        </ul>
        <p className="legal-box__note">
          Kursy pochodzą bezpośrednio z serwisu NBP. Wynik jest wyliczeniem pomocniczym, nie poradą
          podatkową — przy transakcjach nietypowych, zaliczkach i różnicach kursowych obowiązują
          zasady właściwe dla danego zdarzenia.
        </p>
      </details>
    </section>
  );
}
