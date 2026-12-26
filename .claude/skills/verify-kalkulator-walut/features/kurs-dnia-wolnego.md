# Kurs po dniu wolnym

Gdy przed zdarzeniem wypada weekend albo święto, aplikacja bierze ostatnią ogłoszoną tabelę NBP.
Weekend pomija bez komentarza, a o święcie i starszej tabeli B mówi wprost.

## Sub-features

- `weekend` — zdarzenie w sobotę, niedzielę i poniedziałek dostaje kurs z piątku.
- `kalendarz` — stopka kalendarza zapowiada dzień kursu przed kliknięciem.
- `swieto` — brak tabeli w dzień roboczy: wcześniejszy kurs i ostrzeżenie.
- `swieta-i-weekend` — kilka dni wolnych z rzędu.
- `tabela-b` — tabela tygodniowa przesunięta przez święto.

## How to get to it (user POV)

- Wpisanie daty w polu „Data zdarzenia gospodarczego”.
- Przycisk „Otwórz kalendarz” obok pola i wybór dnia; tylko przy myszy, na dotyku jest kalendarz systemowy.

## Driving it with verify.mjs

Preconditions: jak w [README](README.md).

Polecenie: `node .claude/skills/verify-kalkulator-walut/verify.mjs drive weekend swieto`

- **Kalendarz.** Najedź na 08.11.2026. Stopka: niedziela, „kurs pójdzie z 06.11.2026”. Kliknij dzień.
- **Weekend.** 1234,56 EUR dla 08.11, 07.11 i 09.11.2026. Za każdym razem `5422,80 zł`, tabela `217/A/NBP/2026` z 06.11.2026, bez ostrzeżenia.
- **11 listopada.** Zdarzenie 12.11.2026. Wymagany dzień 11.11, tabela `219/A/NBP/2026` z 10.11, `5419,10 zł` i ostrzeżenie o święcie.
- **Boże Narodzenie.** Zdarzenie 29.12.2025. Wymagany dzień 26.12, tabela `248/A/NBP/2025` z 23.12, `5218,98 zł` i ostrzeżenie.
- **Tabela B.** 2500000 VND, zdarzenie 13.11.2026. Tabela `045/B/NBP/2026` z 10.11, `381,20 zł` i ostrzeżenie o tabeli B.
- **Proof.** Zrzuty w katalogach `weekend` i `swieto`.

## Gotchas

- „Wymagany dzień kursu” pokazuje dzień według kalendarza bez świąt (11.11), a nie dzień tabeli. Tak ma być.
- Tabela B z tygodnia 11 listopada 2026 wyszła we wtorek, nie w środę.
- 24.12.2025 NBP nie ogłosił tabeli, więc przed świętami ostatnia jest z 23.12.
- Podpowiedź pod polem daty nie zna świąt: zapowiada „z 11.11.2026 lub z ostatniej wcześniejszej tabeli”.
