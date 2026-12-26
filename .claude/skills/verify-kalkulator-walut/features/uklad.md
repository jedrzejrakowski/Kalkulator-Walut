# Układ na telefonie i komputerze

Po przeliczeniu widać wynik albo błąd, a formularz stoi w miejscu, więc kolejne kwoty wpisuje się bez szukania pól.

## Sub-features

- `wynik-na-ekranie` — na telefonie strona przewija się do wyniku, gdy go nie widać.
- `blad-na-ekranie` — tak samo do błędu pobierania kursu.
- `bez-przewijania` — wynik już widoczny niczego nie przesuwa.
- `ograniczone-animacje` — skok zamiast płynnego przewijania.
- `staly-formularz` — pola i przycisk w tym samym miejscu przed przeliczeniem, po nim i przy uwadze o zmianie danych.
- `filtry-historii` — nic nie wystaje poza kartę przy 390 i 360 px.

## How to get to it (user POV)

- Przycisk „Przelicz na…” na telefonie i na komputerze.
- „Historia” na telefonie.

## Driving it with verify.mjs

Preconditions: jak w [README](README.md).

Polecenie: `node .claude/skills/verify-kalkulator-walut/verify.mjs drive telefon uklad`

- **Wynik.** 390×844, 1234,56 EUR z 18.11.2026. Po przeliczeniu cała kwota jest na ekranie, przewinięcie płynne; z ograniczonymi animacjami jeden skok.
- **Błąd.** 390×844, odcięte API NBP. Komunikat „Brak połączenia z serwisem NBP” jest na ekranie.
- **Bez przewijania.** 390×1500, wynik mieści się od razu. Strona zostaje na górze.
- **Filtry.** Historia przy 390 i 360 px. Pola mieszczą się w karcie, strona nie jest szersza niż ekran.
- **Formularz.** 1366×768, 1920×1080 i 1000×800. Położenie kwoty, daty i przycisku jest identyczne w trzech stanach, a przycisk w całości na ekranie.
- **Proof.** Zrzuty samego ekranu w katalogach `telefon` i `uklad`.

## Gotchas

- Porównuj położenia przy tych samych danych. Dłuższa podpowiedź, np. o pominiętym święcie, albo komunikat o złej kwocie zajmuje dodatkową linię.
- Pasek przewijania pojawia się dopiero z wynikiem. Miejsce na niego rezerwuje `scrollbar-gutter`; bez tego kolumny się zwężają i podpowiedzi zawijają.
- Playwright sam przewija do klikanego przycisku, gdy ten jest poza ekranem. Przewinięcie po przeliczeniu sprawdzaj na ekranie, na którym przycisk widać.
