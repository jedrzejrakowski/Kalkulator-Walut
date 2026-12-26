# Mapa weryfikacji Kalkulatora walut

Źródło prawdy o tym, jak sprawdzać funkcje widoczne dla użytkownika. Przed przebiegiem
przeczytaj plik funkcji, której dotyczy zmiana.

## Baseline preconditions

- `node .claude/skills/verify-kalkulator-walut/verify.mjs doctor` kończy się `WYNIK: OK`.
- Każdy przebieg dostaje czystą przeglądarkę: pusta historia, język `pl-PL`, strefa `Europe/Warsaw`.
- „Dzisiaj” w przeglądarce to 20.11.2026, więc kalendarz otwiera się na listopadzie 2026.
- Kursy z nagrania obejmują EUR i USD od 19.10 do 19.11.2026, VND i KWD od 15.10 do 19.11.2026
  oraz EUR od 8 do 29.12.2025.

## Driving conventions

- Każda zmiana danych idzie przez pola i przyciski, nie przez kod ani `localStorage`.
- Paski przewijania są widoczne, jak w Windows. Inny ekran, dotyk albo ograniczone animacje ustawia `t.karta({...})`.
- Elementów szukaj po roli i polskiej nazwie. Klasy CSS tylko tam, gdzie element nie ma roli
  (`.big-result__value`, `.warning`, `.kalendarz__stopka`).
- Oczekiwane kwoty są wpisane w `verify.mjs` i policzone poza aplikacją.
- Pole daty na zrzutach może mieć zapis `11/12/2026` (miesiąc/dzień). To ustawienie systemu przeglądarki, nie błąd aplikacji.

## Proof and skip reporting

- Podaj przebieg, kod wyjścia i katalog dowodów.
- Napisz, czy kursy były z nagrania, czy z `--live`.
- Funkcji spoza mapy nie zgłaszaj jako sprawdzonej.

## Feature entry contract

Plik funkcji ma tytuł, jeden akapit i cztery sekcje: `Sub-features`, `How to get to it (user POV)`,
`Driving it with verify.mjs`, `Gotchas`.

## Features

- [Przeliczenie](przeliczenie.md) — kwota w walucie obcej na złote albo inną walutę.
- [Nieaktualny wynik](nieaktualny-wynik.md) — wyszarzenie po zmianie danych w formularzu.
- [Układ](uklad.md) — telefon i komputer: co widać po przeliczeniu i co stoi w miejscu.
- [Zaokrąglenia](zaokraglenia.md) — zgodność co do grosza.
- [Waluty z trzema miejscami](trzy-miejsca.md) — KWD i sześć innych walut, od pola kwoty po Excel.
- [Kurs po dniu wolnym](kurs-dnia-wolnego.md) — weekend, święto, tabela B.
- [Kopiowanie opisu](kopiowanie.md) — przy wyniku i w historii, z kwotą do ksiąg.
- [Historia](historia.md) — zapis przeliczeń w przeglądarce, usuwanie i cofanie.

Jeszcze bez przebiegu: zestawienie PDF i Excel poza zapisem kwot w KWD, wykres kursu, ustawienia wyglądu, logowanie
i konta (serwer z `vps/`).
