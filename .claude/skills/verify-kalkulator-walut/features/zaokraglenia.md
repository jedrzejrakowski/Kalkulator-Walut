# Zaokrąglenia

Wynik zgadza się co do grosza z ręcznym rachunkiem: połówka grosza idzie w górę, a przy przeliczeniu
na inną walutę złote są zaokrąglane przed dzieleniem, bo ta kwota trafia do ksiąg.

## Sub-features

- `polowka` — iloczyn kończący się równo na pół grosza zaokrągla się w górę.
- `przed-dzieleniem` — waluta docelowa liczona z zaokrąglonych złotych.
- `za-duzo-miejsc` — kwota z więcej niż dwoma miejscami po przecinku daje komunikat, bez przeliczenia i zaokrąglania. Waluty z trzema miejscami opisuje [trzy-miejsca](trzy-miejsca.md).

## How to get to it (user POV)

- Każde przeliczenie na ekranie startowym; wynik w karcie „Wynik przeliczenia”.

## Driving it with verify.mjs

Preconditions: jak w [README](README.md).

Polecenie: `node .claude/skills/verify-kalkulator-walut/verify.mjs drive zaokraglenia`

- **Połówka 1.** 62 EUR, zdarzenie 09.11.2026, kurs 4,3925. Iloczyn 272,335, wynik `272,34 zł`.
- **Połówka 2.** 990 EUR, zdarzenie 12.11.2026, kurs 4,3895. Iloczyn 4345,605, wynik `4345,61 zł`.
- **Przed dzieleniem.** 1,05 EUR na USD, zdarzenie 18.11.2026. Złote `4,62 zł`, wynik `1,15 USD`.
- **Za dużo miejsc.** Wpisz `10,005`, potem `1234.567`, i wyjdź z pola. Komunikat „Kwota ma więcej niż dwa miejsca po przecinku”, wpis bez zmian, przycisk nieaktywny. Po poprawieniu na `10,01` wynik `44,08 zł`.
- **Proof.** Zrzuty `01`–`04` w katalogu `zaokraglenia`.

## Gotchas

- Kwoty są dobrane celowo: zwykłe `Math.round(a * b * 100) / 100` daje 272,33 i 4345,60,
  a pominięcie zaokrąglenia złotych daje 1,16 USD. Przypadkowa kwota zwykle nie wykryje błędu.
- `10.005` i `1.234` to poprawne kwoty: kropka przed dokładnie trzema cyframi, z jedną do trzech cyfr
  przed nią, oddziela tysiące. `1234.567` i `0.005` nie mogą nią być, więc dają komunikat.
- Odrzucona kwota nie kasuje poprzedniego wyniku z ekranu. Patrz na przycisk i komunikat, nie na kartę wyniku.
