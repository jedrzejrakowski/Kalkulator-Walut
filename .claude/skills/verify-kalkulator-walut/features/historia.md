# Historia przeliczeń

Każde udane przeliczenie zapisuje się samo w przeglądarce, z danymi potrzebnymi na dowodzie.

## Sub-features

- `zapis` — wiersz z datą, kwotą, kursem, tabelą i wynikiem.
- `bez-dubli` — powtórzone przeliczenie nie dodaje wiersza.
- `trwalosc` — wpisy zostają po odświeżeniu.
- `usuwanie` — usunięty wpis nie wraca.

## How to get to it (user POV)

- Przycisk „Historia” na pasku; licznik na ikonie pokazuje liczbę wpisów.

## Driving it with verify.mjs

Preconditions: jak w [README](README.md); historia jest pusta.

Polecenie: `node .claude/skills/verify-kalkulator-walut/verify.mjs drive historia`

- **Zapis i brak dubli.** Dwa razy przelicz 1234,56 EUR z 12.11.2026, potem 62 EUR z 09.11.2026. Są dwa wiersze.
- **Dane wiersza.** Wiersz z 12.11.2026 ma kurs `4,3895 zł`, tabelę `219/A/NBP/2026` z 10.11.2026 i `5419,10 zł`.
- **Trwałość.** Odśwież stronę. Nadal dwa wiersze.
- **Usunięcie.** Kliknij „Usuń przeliczenie z 09.11.2026” i odśwież. Zostaje jeden wiersz.
- **Proof.** Zrzuty `01`–`02` w katalogu `historia`.

## Gotchas

- Dubel rozpoznawany jest tylko względem ostatniego wpisu. A, B, A daje trzy wiersze.
- Po odświeżeniu aplikacja wraca na ekran przeliczania.
- Zalogowana osoba ma osobną historię; lokalnie, bez logowania, jest jedna wspólna.
