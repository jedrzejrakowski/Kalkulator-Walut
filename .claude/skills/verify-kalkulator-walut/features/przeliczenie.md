# Przeliczenie

Użytkownik podaje kwotę, walutę i datę zdarzenia, a aplikacja przelicza ją według kursu średniego
NBP z ostatniego dnia roboczego przed zdarzeniem — na złote albo przez złotego na inną walutę.

## Sub-features

- `eur-pln` — kwota w złotych z numerem i datą tabeli.
- `zapis-kwoty` — `1234,56` i `1234.56` dają ten sam wynik.
- `eur-usd` — przeliczenie przez złotego, z kwotą do ksiąg i oboma kursami.
- `tabela-b` — waluta spoza tabeli A, kurs z pełną dokładnością.
- `dwie-tabele` — waluty z różnych tabel i różnych dni.
- `panel` — wskazówki „Jak to zaksięgować” i odstęp nad „Podstawą prawną”.

## How to get to it (user POV)

- Ekran startowy, karta „Transakcja”; z innego ekranu przycisk „Przelicz” na pasku.
- Walutę wybiera się w polach „Waluta” i „Przelicz na”, z wyszukiwarką po kodzie albo nazwie.

## Driving it with verify.mjs

Preconditions: jak w [README](README.md).

Polecenie: `node .claude/skills/verify-kalkulator-walut/verify.mjs drive przeliczenie`

- **EUR na złote.** 1234,56 EUR, zdarzenie 18.11.2026. Wynik `5436,01 zł`, kurs `4,4032 zł`, tabela `223/A/NBP/2026` z 17.11.2026, bez ostrzeżenia.
- **Zapis z kropką.** Kwota `1234.56`. Wynik bez zmian.
- **EUR na USD.** W „Przelicz na” szukaj `dolar`. Wynik `1358,26 USD`, w wierszu „Wartość w złotych” `5436,01 zł`.
- **VND na złote.** W „Waluta” szukaj `dong`, kwota 2500000. Wynik `381,20 zł`, kurs `0,00015248 zł`.
- **EUR na VND.** 100 EUR. Wynik `2 887 722,98 VND` i jedno ostrzeżenie: ostatni kurs VND jest z 10.11.2026. O EUR ani słowa.
- **Panel.** `verify.mjs drive panel`: 1234,56 EUR na USD przy szerokości 1920, 1440, 1000 i 700 px. Ostatnia wskazówka odróżnia wymianę waluty od pozostałych przypadków, a między listą a linią jest co najmniej 16 px.
- **Proof.** Zrzuty `01`–`04` w katalogu `przeliczenie` i po jednym na szerokość w `panel`.

## Gotchas

- Przy dwóch walutach każda ze starszą tabelą ma własne ostrzeżenie. Czytaj, którą walutę wymienia,
  a nie tylko, czy ostrzeżenie jest.
- Przycisk wyboru celu nazywa się „Przelicz na złoty polski”, a przycisk liczenia „Przelicz na złote”.
  Pierwszy ma `aria-haspopup="listbox"`.
- Karta wyniku układa się inaczej przy trzech, dwóch i jednej kolumnie. Zmianę odstępów sprawdzaj we wszystkich.
- Lista z nagrania ma cztery waluty; pełną zobaczysz tylko z `--live`.
- W trybie deweloperskim React pobiera listę walut dwa razy. To nie błąd.
