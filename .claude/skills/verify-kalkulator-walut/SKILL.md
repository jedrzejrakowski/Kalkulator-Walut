---
name: verify-kalkulator-walut
description: Sprawdza Kalkulator walut NBP w prawdziwej przeglądarce na lokalnym serwerze - przeliczenie, zaokrąglenia do grosza, waluty z trzema miejscami po przecinku, kurs NBP po weekendzie i święcie, historię, panel wyniku i jego wyszarzanie po zmianie danych, układ na telefonie i komputerze, kopiowanie opisu i cofanie usunięcia. Użyj po każdej zmianie w src/ (zwłaszcza App, convert, grosze, dates, kalendarz, nbp, money, ResultPanel, fields, index.css), przed otwarciem PR i gdy trzeba dowieść, że kalkulator liczy poprawnie.
---

# Weryfikacja Kalkulatora walut

Skrypt `verify.mjs` sam uruchamia aplikację na `127.0.0.1`, klika w niej jak użytkownik,
porównuje wynik z kwotami policzonymi poza aplikacją i zostawia dowody.

**Tylko lokalnie.** Nie kieruj go na `kalkulator.apkownia.cloud` ani na serwer VPS.
Przeglądarka przepuszcza wyłącznie własny adres i `api.nbp.pl`; każdy inny host kończy
przebieg błędem. Scalenie do `main` wdraża aplikację na produkcję (`.github/workflows/ci.yml`),
chyba że zmienia tylko `.claude/**` i pliki `.md`. Weryfikacja nigdy nie jest powodem, żeby scalać.

Wszystkie polecenia uruchamiaj z katalogu głównego repo.

## Launch

Raz po sklonowaniu (Node 22+):

```bash
npm ci
npm i --no-save playwright
npx playwright install chromium
```

`--no-save` nie zmienia `package.json` ani `package-lock.json`, ale kolejne `npm ci` usuwa
Playwrighta — wtedy powtórz drugie polecenie.

Serwera nie uruchamia się osobno. Każde wywołanie `verify.mjs` startuje własny serwer Vite
z konfiguracji repo (ta sama aplikacja co `npm run dev`, bez logowania) na pierwszym wolnym
porcie od 5199 i zamyka go na końcu. Aplikacja jest gotowa, gdy pole „Waluta” zmieni się
z pola tekstowego w listę — skrypt na to czeka. Kilka przebiegów może iść równolegle.

## Doctor

```bash
node .claude/skills/verify-kalkulator-walut/verify.mjs doctor
```

Podaje adres własnego serwera, commit i gałąź, informację o niezapisanych zmianach oraz
źródło kursów. Kod 0 i `WYNIK: OK` znaczą, że warto jechać dalej. `drive` robi to samo na początku.

## Drive

```bash
node .claude/skills/verify-kalkulator-walut/verify.mjs drive all
node .claude/skills/verify-kalkulator-walut/verify.mjs drive zaokraglenia swieto
```

| Przebieg | Co sprawdza | Opis |
| --- | --- | --- |
| `przeliczenie` | EUR → PLN, EUR → USD, VND z tabeli B, EUR → VND | [przeliczenie](features/przeliczenie.md) |
| `zaokraglenia` | połówki grosza, zaokrąglenie złotych przed dzieleniem, odrzucenie kwoty z trzema miejscami | [zaokraglenia](features/zaokraglenia.md) |
| `weekend` | sobota, niedziela, poniedziałek → kurs z piątku | [kurs-dnia-wolnego](features/kurs-dnia-wolnego.md) |
| `swieto` | 11 listopada, Boże Narodzenie, tabela B po święcie | [kurs-dnia-wolnego](features/kurs-dnia-wolnego.md) |
| `trzy-miejsca` | KWD: kwota, zmiana waluty, historia, opis, wydruk, Excel | [trzy-miejsca](features/trzy-miejsca.md) |
| `nieaktualny` | wyszarzenie wyniku po zmianie kwoty, waluty, celu i daty | [nieaktualny-wynik](features/nieaktualny-wynik.md) |
| `telefon` | wynik i błąd widoczne po przeliczeniu, filtry historii w karcie | [uklad](features/uklad.md) |
| `uklad` | pola i przycisk w stałym miejscu na 1366, 1920 i 1000 px | [uklad](features/uklad.md) |
| `panel` | wskazówka o różnicach kursowych, odstęp nad „Podstawą prawną” | [przeliczenie](features/przeliczenie.md) |
| `kopiowanie` | „Kopiuj opis” przy wyniku i w historii, odmowa przeglądarki, kwota do ksiąg | [kopiowanie](features/kopiowanie.md) |
| `cofanie` | „Usunięto. Cofnij”: telefon, klawiatura, kolejność, czas | [historia](features/historia.md) |
| `historia` | zapis, brak dubli, odświeżenie, usunięcie | [historia](features/historia.md) |

Kod wyjścia: 0 — wszystko się zgadza, 1 — błąd, 2 — złe wywołanie.

**Kursy.** Domyślnie pochodzą z `nbp-nagranie.json` — prawdziwych tabel NBP dla EUR, USD, VND i KWD.
Pytanie spoza nagrania kończy przebieg błędem, zamiast udawać święto. Z siecią dodaj `--live`:
kursy przyjdą z `api.nbp.pl`, a oczekiwane kwoty zostają te same, bo tabele archiwalne się
nie zmieniają. Użyj `--live` po każdej zmianie w `src/domain/nbp.ts`.

## Evidence

Skrypt wypisuje katalog dowodów, domyślnie `<katalog tymczasowy>/dowody-kalkulator-walut/<czas>-<port>/`.
Zmienisz go zmienną `DOWODY`. W podkatalogu każdego przebiegu są:

- `NN-*.png` i `NN-*.aria.txt` — zrzut i drzewo dostępności z formularzem i wynikiem naraz,
- `wynik.json` — każde sprawdzenie z wartością oczekiwaną i otrzymaną oraz zapytania do NBP.

Dowodem jest wartość z ekranu, nie zielone `npm test`. Oczekiwane kwoty licz poza aplikacją
(np. `decimal` w Pythonie) i nie importuj niczego z `src/`. Otwórz przynajmniej jeden zrzut.

## Cleanup

Skrypt zamyka swoją przeglądarkę, serwer i pamięć podręczną Vite, także po błędzie. Dowody
zostają. Po przerwaniu Ctrl+C może zostać katalog `kw-vite-*` w katalogu tymczasowym — można go usunąć.

## Helpers

- `verify.mjs` — jedyny skrypt, polecenia jak wyżej.
- `nbp-nagranie.json` — kursy; `od` i `do` to zakres, dla którego nagranie jest kompletne.
  Nowe dni dopisuj z `https://api.nbp.pl/api/exchangerates/rates/a/eur/RRRR-MM-DD/RRRR-MM-DD/?format=json`.

Mapa funkcji i zasady jej uzupełniania: [features/README.md](features/README.md).
