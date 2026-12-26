# Nieaktualny wynik

Gdy po przeliczeniu zmienią się dane w formularzu, stary wynik zostaje na ekranie, ale wyszarzony i z uwagą
„Dane się zmieniły, przelicz ponownie”. Wraca do zwykłego wyglądu po przywróceniu danych albo przeliczeniu.

## Sub-features

- `zmiana` — kwota, waluta, waluta docelowa i data, każda osobno.
- `powrot` — te same dane co przy przeliczeniu przywracają wynik.
- `zapis-kwoty` — `10`, `10,00` i `10.00` to ta sama kwota.
- `ponowne-przeliczenie` — nowy wynik bez uwagi.

## How to get to it (user POV)

- Karta „Wynik przeliczenia” po zmianie dowolnego pola karty „Transakcja”.

## Driving it with verify.mjs

Preconditions: jak w [README](README.md); historia jest pusta.

Polecenie: `node .claude/skills/verify-kalkulator-walut/verify.mjs drive nieaktualny`

- **Zapis kwoty.** Wpisz `10`, zdarzenie 18.11.2026, przelicz. Pole pokazuje `10,00`, wynik `44,03 zł` bez uwagi.
- **Zmiany.** Kolejno kwota `25`, waluta USD, cel USD, data 17.11.2026. Za każdym razem uwaga nad wynikiem, wynik wyszarzony, kwota nadal `44,03 zł`. Po przywróceniu zwykły wygląd.
- **Historia.** Same zmiany nie dodają wpisu.
- **Ponowne przeliczenie.** 25 EUR. Wynik `110,08 zł` bez uwagi, w historii drugi wpis.
- **Proof.** Zrzuty `01`–`02` w katalogu `nieaktualny`.

## Gotchas

- Krycie wyniku ma zostać między 0,6 a 0,7: niżej kwota jest nieczytelna, wyżej wygląda na aktualną.
- Wykres kursu się nie wyszarza. Opisuje walutę z ostatniego przeliczenia i ma ją w tytule.
- Kwota niepoprawna, na przykład `10,005` EUR, też jest zmianą: widać wtedy i komunikat przy polu, i uwagę nad wynikiem.
- Uwaga ma rolę `status`, a błąd pobierania kursu w tej samej kolumnie `alert`.
