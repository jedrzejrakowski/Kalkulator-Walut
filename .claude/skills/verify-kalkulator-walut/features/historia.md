# Historia przeliczeń

Każde udane przeliczenie zapisuje się samo w przeglądarce, z danymi potrzebnymi na dowodzie.

## Sub-features

- `zapis` — wiersz z datą, kwotą, kursem, tabelą i wynikiem.
- `bez-dubli` — powtórzone przeliczenie nie dodaje wiersza.
- `trwalosc` — wpisy zostają po odświeżeniu.
- `usuwanie` — usunięty wpis nie wraca sam.
- `cofanie` — „Usunięto. Cofnij” przez 8 sekund przywraca wpis na to samo miejsce.
- `przyciski-na-telefonie` — co najmniej 44 px wysokości i wyraźny odstęp.

## How to get to it (user POV)

- Przycisk „Historia” na pasku; licznik na ikonie pokazuje liczbę wpisów.

## Driving it with verify.mjs

Preconditions: jak w [README](README.md); historia jest pusta.

Polecenie: `node .claude/skills/verify-kalkulator-walut/verify.mjs drive historia`

- **Zapis i brak dubli.** Dwa razy przelicz 1234,56 EUR z 12.11.2026, potem 62 EUR z 09.11.2026. Są dwa wiersze.
- **Dane wiersza.** Wiersz z 12.11.2026 ma kurs `4,3895 zł`, tabelę `219/A/NBP/2026` z 10.11.2026 i `5419,10 zł`.
- **Trwałość.** Odśwież stronę. Nadal dwa wiersze.
- **Usunięcie.** Kliknij „Usuń przeliczenie z 09.11.2026” i odśwież. Zostaje jeden wiersz.
- **Cofanie, telefon.** `verify.mjs drive cofanie`: 8 wpisów, usuń siódmy na przewiniętej liście. Komunikat jest na ekranie; „Cofnij” przywraca kolejność `8 7 6 5 4 3 2 1`, także po odświeżeniu.
- **Cofanie, klawiatura.** Enter na „Usuń” przenosi fokus na „Cofnij”, drugi Enter przywraca wpis i wraca na niego fokusem.
- **Cofanie, przypadki brzegowe.** Kolejne usunięcie zastępuje komunikat, nowe przeliczenie z międzyczasu zostaje, po 8 sekundach komunikat znika.
- **Proof.** Zrzuty `01`–`02` w katalogach `historia` i `cofanie`.

## Gotchas

- Dubel rozpoznawany jest tylko względem ostatniego wpisu. A, B, A daje trzy wiersze.
- Przez pół sekundy po usunięciu kolejne „Usuń” nie działa, żeby podwójne kliknięcie nie skasowało dwóch wpisów.
- Odświeżenie strony w ciągu 8 sekund zamyka komunikat, a wpis zostaje usunięty.
- „Wyczyść historię” ma osobne pytanie i nie da się jej cofnąć; zamyka też komunikat o usunięciu.
- Zegar przyspieszaj przez `s.clock.fastForward`, nie czekaj 8 sekund.
- Po odświeżeniu aplikacja wraca na ekran przeliczania.
- Zalogowana osoba ma osobną historię; lokalnie, bez logowania, jest jedna wspólna.
