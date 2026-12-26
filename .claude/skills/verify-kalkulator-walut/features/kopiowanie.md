# Kopiowanie opisu

„Kopiuj opis” wstawia do schowka jedną linię na dowód. Działa tak samo przy wyniku i w historii. Przy przeliczeniu
na inną walutę niż złoty zielone pole pokazuje też kwotę do ksiąg.

## Sub-features

- `kopiuj-wynik` — przycisk pod zielonym polem, potwierdzenie „Skopiowano”.
- `nieaktualny` — zablokowany, gdy dane w formularzu się zmieniły.
- `odmowa` — komunikat, gdy przeglądarka nie pozwoli skopiować.
- `kwota-do-ksiag` — druga linia w zielonym polu, tylko przy walucie innej niż złoty.

## How to get to it (user POV)

- Karta „Wynik przeliczenia” po przeliczeniu.
- „Historia”, przycisk w wierszu.

## Driving it with verify.mjs

Preconditions: jak w [README](README.md); historia jest pusta.

Polecenie: `node .claude/skills/verify-kalkulator-walut/verify.mjs drive kopiowanie`

- **Na złote.** 1234,56 EUR z 12.11.2026. Bez linii „do ksiąg”.
- **Na VND.** Zmień cel: przycisk zablokowany. Przelicz: `5419,10 zł do ksiąg`, przycisk działa.
- **Schowek.** Pełny opis z obiema tabelami i datą zdarzenia. „Skopiowano” znika po ok. 2 sekundach.
- **Historia.** Tekst z wiersza jest identyczny z tekstem spod wyniku.
- **Odmowa.** „Nie udało się skopiować.” przy wyniku i w wierszu historii.
- **Proof.** Zrzuty `01`–`03` w katalogu `kopiowanie`.

## Gotchas

- Zapis do schowka jest asynchroniczny. Na „Skopiowano” czekaj, nie czytaj przycisku od razu po kliknięciu.
- Odmowę udaje podmieniony `navigator.clipboard.writeText`; w testach Chromium ma zgodę na schowek.
- Komunikat odmowy ma rolę `alert`, tak jak błąd pobierania kursu w tej samej kolumnie.
