# Waluty z trzema miejscami po przecinku

BHD, IQD, JOD, KWD, LYD, OMR i TND dzielą się na tysięczne. Kwota w nich może mieć trzy miejsca po przecinku
i tak jest pokazywana wszędzie, a wynik w tych walutach zaokrągla się do trzech miejsc. Złote zostają przy groszach.

## Sub-features

- `kwota` — trzy miejsca przyjęte, czwarte odrzucone z komunikatem.
- `zmiana-waluty` — kwota jest sprawdzana od nowa po każdej zmianie waluty źródłowej.
- `cel` — wynik w KWD do trzech miejsc.
- `zapis-wszedzie` — wynik, historia, skopiowany opis, wydruk i Excel.

## How to get to it (user POV)

- Wybór jednej z tych walut w polu „Waluta” albo „Przelicz na”.
- Ekran „Historia”: tabela, „Kopiuj opis”, „PDF” i „Excel”.

## Driving it with verify.mjs

Preconditions: jak w [README](README.md); historia jest pusta.

Polecenie: `node .claude/skills/verify-kalkulator-walut/verify.mjs drive trzy-miejsca`

- **KWD na złote.** W „Waluta” szukaj `kuwej`, kwota `10,005`, zdarzenie 18.11.2026. Wynik `126,74 zł`, podpis „za 10,005 KWD”.
- **Zmiana na EUR.** Komunikat „więcej niż dwa miejsca po przecinku”, wpis `10,005` bez zmian, przycisk nieaktywny. Powrót do KWD zdejmuje blokadę.
- **Czwarte miejsce.** `10,0055` daje komunikat „więcej niż trzy miejsca po przecinku”.
- **Kropka.** `10.005` to 10 005 KWD, wynik `126 744,34 zł`.
- **EUR na KWD.** 100 EUR. Wynik `34,758 KWD`, w złotych `440,32 zł`.
- **Historia i eksport.** Trzy miejsca w wierszach historii, w skopiowanym opisie, w wydruku i w sumie KWD (`10 015,005`).
- **Proof.** Zrzuty `01`–`04` i `zestawienie.xlsx` w katalogu `trzy-miejsca`.

## Gotchas

- Kwota, która mieści się w nowej walucie, zmienia tylko zapis: `10,000` KWD staje się `10,00` EUR, bez komunikatu.
- Nagranie ma z tych walut tylko KWD. Pozostałe sprawdza `src/domain/__tests__/trzyMiejsca.test.ts`.
- Wpisy historii sprzed tej zmiany mają wynik w KWD zaokrąglony do dwóch miejsc, więc pokazują zero na końcu.
