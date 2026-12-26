# Kalkulator walut NBP

Przelicza kwotę w walucie obcej na złote według **kursu średniego NBP z ostatniego dnia
roboczego poprzedzającego zdarzenie gospodarcze** — tak, jak wymaga art. 11a ust. 2 ustawy
o PIT, art. 15 ust. 1 ustawy o CIT oraz art. 31a ust. 1 ustawy o VAT.

## Obie tabele kursów

| Tabela | Co zawiera | Kiedy ogłaszana |
| --- | --- | --- |
| A | waluty wymienialne | każdy dzień roboczy |
| B | pozostałe, w tym rynki wschodzące | raz w tygodniu, zwykle w środy |

Aplikacja pyta najpierw o tabelę A, a gdy NBP nie ogłasza tam danej waluty — o tabelę B.
Dzięki temu działa również dla walut azjatyckich, których w tabeli A nie ma.

Lista walut pobierana jest **prosto z API NBP**, z obu tabel. W kodzie nie ma wpisanego na
stałe spisu kodów: NBP przenosi waluty między tabelami i dopisuje nowe, więc każda lista
w kodzie zdezaktualizowałaby się bez ostrzeżenia. Gdy API jest nieosiągalne, kod waluty
można wpisać ręcznie.

## Przeliczanie między walutami obcymi

Waluta docelowa inna niż złoty prowadzi przeliczenie przez złotego: kwota razy kurs
źródłowy daje wartość w złotych, a ta podzielona przez kurs docelowy daje wynik.
NBP ogłasza wszystkie kursy względem złotego, więc innej drogi nie ma — i tej samej
wymaga art. 11a ust. 2 ustawy o PIT, który zakazuje kursów krzyżowych z rynku.

Wartość w złotych zaokrąglana jest do groszy przed dalszym przeliczeniem, bo to ona
trafia do ksiąg. Dzięki temu rachunek pokazany na ekranie odtwarza się krok po kroku.
Wynik w walucie docelowej ma dwa miejsca po przecinku, a w dinarach i rialu omańskim trzy.

**Zaokrąglenie do groszy liczymy na liczbach całkowitych**, nie zmiennoprzecinkowych
(`src/domain/grosze.ts`). Liczba 400,055 leży w pamięci komputera jako 400,05499999…,
więc zwykłe zaokrąglenie dawało 400,05 zamiast 400,06 — i tak było przy każdej kwocie
kończącej się równo na połówce grosza. Kwotę i kurs rozkładamy na cyfry, mnożymy
dokładnie i zaokrąglamy raz, na końcu: końcówki od pół grosza w górę. Test porównuje
wynik ze wzorcem na dwustu tysiącach losowych par kwoty i kursu.

Obie waluty mogą pochodzić z różnych tabel, a wtedy także z różnych dni — tabela B
bywa starsza, bo ogłaszana jest raz w tygodniu. Wynik pokazuje obie tabele osobno.

## Wybór waluty

NBP ogłasza ponad sto czterdzieści walut, więc zwykła lista rozwijana przeglądarki
nie wystarcza — trzeba szukać po kodzie albo nazwie. Oba pola działają tak samo:
pokazują bieżący wybór, a klik otwiera panel z wyszukiwarką, który wypływa nad
formularzem. Dwie listy rozwinięte na stałe zajmowałyby ponad pół ekranu na wybór,
który po ustawieniu rzadko się zmienia.

Nad wyszukiwarką waluty źródłowej stoi podział na tabele, bo zawęża inaczej niż
ona — po rytmie ogłaszania, a nie po nazwie. Dla księgowego to rozróżnienie
istotne: kurs z tabeli B bywa starszy od wymaganego dnia, bo NBP ogłasza ją
zwykle w środy. Po wyborze pole mówi wprost, z której tabeli pochodzi kurs.

Wspólny jest cały mechanizm pola — `src/components/PoleWaluty.tsx` — bo oba
różnią się tylko zawartością listy i tym, co stoi nad wyszukiwarką. Samo szukanie
siedzi w `src/domain/szukaj.ts` i pomija znaki diakrytyczne w obie strony:
„filipinskie” trafia tak samo jak „filipińskie”.
Nikt nie sięga po ogonki, szukając waluty w pośpiechu.

Waluta źródłowa nie pojawia się na liście celów, a wybranie jej po lewej stronie
cofa cel do złotego — przeliczenie waluty na samą siebie nie miałoby sensu.

## Kalendarz daty zdarzenia

Rozwijany kalendarzyk jest własny, bo natywny nie wie nic o regule z art. 11a
ust. 2: że sobota cofa kurs do piątku, a święto do dnia przed nim. Siatka niesie
to wprost — weekendy i święta innym kolorem, przerywany pierścień na dniu, z którego pójdzie kurs, dni
z przyszłości wygaszone, a pod spodem zdanie tłumaczące wybór.

Pierścień i zdanie idą za dniem **pod kursorem**, nie za wyborem: skutek ma być
widoczny przed kliknięciem, a nie po nim. To ta sama konwencja co na wykresie,
gdzie przerywana kreska wskazuje kurs użyty do księgowania.

Wpisywanie daty zostaje natywne — podmieniamy wyłącznie rozwijany kalendarzyk,
więc datę dalej da się wklepać cyframi, bez sięgania po mysz.

Na urządzeniach dotykowych własnego kalendarza nie ma: systemowy wybierak
z bębenkami jest tam wyraźnie wygodniejszy od siatki, w którą trzeba celować.
Decyduje zapytanie `(hover: hover) and (pointer: fine)`, a nie szerokość okna —
bo chodzi o rodzaj wskaźnika, nie o rozmiar ekranu.

## Wyszukiwanie kursu

Zamiast odpytywać API dzień po dniu, aplikacja pobiera **zakres szesnastu dni** kończący się
wymaganym dniem i bierze ostatnią ogłoszoną tabelę. Jedno zapytanie zamiast kilkunastu,
a przy okazji poprawna obsługa świąt oraz tygodniowego rytmu tabeli B.

Wymagany dzień to ostatni dzień roboczy przed zdarzeniem: `src/domain/dates.ts` pomija weekendy
i święta z ustawy o dniach wolnych od pracy, także ruchome, a Wigilię od 2025 r. Pominięte święta
wymienia podpowiedź pod datą.

Gdy kurs pochodzi z dnia wcześniejszego niż wymagany, aplikacja mówi o tym wprost, osobno dla
każdej waluty — zwykle przez tygodniową tabelę B.

## Nieaktualny wynik

Po zmianie kwoty, waluty, waluty docelowej albo daty poprzedni wynik zostaje na ekranie wyszarzony,
z uwagą „Dane się zmieniły, przelicz ponownie”. Porównywane są wartości, a nie zapis: 10 i 10,00 to
ta sama kwota. Powrót do poprzednich danych przywraca zwykły wygląd.

## Zapis kwoty

Kwota może mieć najwyżej dwa miejsca po przecinku, a w walutach dzielonych na tysięczne — BHD, IQD,
JOD, KWD, LYD, OMR i TND — trzy. Tyle samo miejsc pokazują wynik, historia, wydruk, Excel i kopiowany
opis. Dłuższej kwoty aplikacja nie zaokrągla ani nie przelicza, tylko prosi o poprawienie; po zmianie
waluty sprawdza ją od nowa. Pojedyncza kropka oddziela tysiące, gdy stoi za nią
dokładnie trzy cyfry, a przed nią od jednej do trzech (`1.234`); w innych miejscach jest dziesiętna.

## Układ

Trzy bloki obok siebie: formularz, wynik, wykres. Przy dwóch kolumnach wykres
lądował pod wynikiem i strona rosła na dwa ekrany — trzeba było przewijać, żeby
go w ogóle zobaczyć. Na monitorze Full HD zostawało przy tym ponad siedemset
pikseli pustego marginesu po bokach, bo strona trzymała się szerokości 1160 px.
Trzecia kolumna zajmuje to miejsce, zamiast zabierać je formularzowi.

| Szerokość okna | Układ |
| --- | --- |
| od 1200 px | trzy kolumny obok siebie, strona do 1640 px |
| 940–1199 px | formularz po lewej, wynik nad wykresem po prawej |
| poniżej 940 px | jedna kolumna, kolejno formularz, wynik, wykres |

Granica trzech kolumn stoi na 1200 px, a nie wyżej, bo laptop 15,6" rzadko
daje więcej: 1366×768 albo 1920×1080 przy skalowaniu Windows 125–150% to
1280–1536 px logicznych. Przy dwóch kolumnach strona rosła tam do 1405 px
i wracał problem, dla którego trzecia kolumna w ogóle powstała.

Osobno liczy się wysokość okna. Poniżej 860 px nagłówek układa się w rzędzie —
logo obok tytułu zamiast nad nim — bo wyśrodkowany zajmuje 199 px, czyli jedną
trzecią ekranu laptopa. Na monitorze stacjonarnym próg się nie włącza.

Rozmieszczenie opisane jest nazwanymi obszarami siatki, więc kolejność w kodzie
zostaje ta sama we wszystkich trzech układach — zmienia się tylko mapa obszarów.

Karty w jednym rzędzie kończą się na tej samej wysokości, a treść mają różnej
długości. Wykres wypełnia wolne miejsce rysunkiem, karta wyniku przy trzech
kolumnach rozkłada je między swoje sekcje, a karta bez treści układa komunikat
na środku.

Formularz się nie rozciąga: pola i przycisk stoją w tym samym miejscu przed
przeliczeniem i po nim, bo zwykle liczy się kilka faktur z rzędu. Wolne miejsce
zostaje pod przyciskiem. Z tego samego powodu strona ma zarezerwowane miejsce
na pasek przewijania (`scrollbar-gutter`).

Na telefonie wynik jest pod formularzem, więc po przeliczeniu strona przewija się
do niego albo do błędu pobierania kursu — tylko gdy go nie widać i bez animacji,
jeśli system prosi o ich ograniczenie. Poniżej 760 px nagłówek też stoi w rzędzie.

## Wykres historyczny

Pod wynikiem rysuje się przebieg kursu z ostatnich 30, 90 albo 365 dni — z tych samych
tabel NBP, z których liczy się księgowanie. Przerywana pionowa kreska i pierścień
wskazują dzień kursu użytego do przeliczenia, żeby było widać, czy wypadł on wysoko,
czy nisko na tle okresu.

Najechanie kursorem czyta wartość z najbliższego notowania; sekcja *Notowania w tabeli*
podaje ten sam szereg liczbami, dla czytników ekranu i do przeklejenia.

Geometria siedzi w `src/domain/wykres.ts` jako czysta matematyka — skale, kreski osi
i ścieżki — więc testy sprawdzają, że każda podpisana kreska mieści się w zakresie,
a punkty nie wychodzą poza pole rysowania. Wykres rysowany jest w jednostkach równych
pikselom kontenera: gdyby ramka miała stałą szerokość, na telefonie przeglądarka
przeskalowałaby rysunek razem z podpisami osi i daty stałyby się nieczytelne.

Wysokość rysunku wynika z wysokości karty, a gęstość kresek osi z wysokości
rysunku. W wysokiej kolumnie skala obejmuje dane ciaśniej — inaczej ten sam
zaokrąglony zakres zostawiałby pod linią połowę pustego pola.

Zakres ograniczony jest do roku, bo API NBP nie przyjmuje dłuższych okresów.

## Daty

Wszystkie rachunki na datach idą po UTC, a zegar lokalny czyta wyłącznie funkcja `dzisiaj`.
Mieszanie `toISOString()` z `getDate()` powoduje, że latem między północą a drugą w nocy
data cofa się o dobę — testy w `src/domain/__tests__/dates.test.ts` pilnują, żeby to nie
wróciło.

## Historia przeliczeń

Pasek przy lewej krawędzi przełącza dwa ekrany: przeliczanie i historię. Ikona
historii niesie licznik zapisanych pozycji, żeby od razu było widać, czy jest
po co tam zaglądać. Na wąskim ekranie pasek wraca do biegu strony jako rząd nad
kartami — przyklejony zabierałby telefonowi połowę i tak skąpej szerokości.

Każde udane przeliczenie zapisuje się samo. Historia przydaje się tylko wtedy,
gdy jest kompletna, a osobny przycisk „zapisz" łatwo pominąć. Powtórzone
przeliczenie tego samego zdarzenia nie dubluje wiersza, a pojedyncze wpisy
i całość da się usunąć.

Wiersz niesie komplet danych z dowodu: datę zdarzenia, kwotę, kurs, numer tabeli
NBP i jej datę oraz wynik. Po tygodniu sama kwota i wynik niczego nie tłumaczą.
„Kopiuj opis" wstawia do schowka jedną linię gotową do wklejenia w opis dowodu —
jedną, bo pola opisu w programach księgowych bywają jednowierszowe. Ten sam
przycisk jest pod wynikiem, zablokowany, gdy wynik jest nieaktualny. Gdy przeglądarka
nie pozwoli skopiować, aplikacja o tym mówi.

Po „Usuń” przez 8 sekund widać „Usunięto. Cofnij”. Cofnięcie wstawia wpis na to samo
miejsce i nie rusza przeliczeń dodanych w międzyczasie.

Na telefonie wiersz nie mieści się nawet w połowie, więc poniżej 760 px tabela
rozkłada się na kafelki: te same dane, jedno pod drugim.

**Sortowanie i filtr.** Nagłówki *Zdarzenie*, *Kwota* i *Wynik* sortują po
kliknięciu: rosnąco, malejąco, a za trzecim razem wracają do kolejności liczenia
— bez tego kroku nie dałoby się wrócić do stanu wyjściowego. Sortowanie jest
stabilne, więc dwa przeliczenia z tego samego dnia zachowują kolejność.

Po wyniku sortujemy zawsze po wartości w złotych, bo to jedyna liczba wspólna
dla wszystkich walut. Sortowanie po kwocie w walucie obcej ma sens dopiero po
zawężeniu do jednej waluty — milion dongów i dwieście euro to nie ta sama skala
— i stopka mówi o tym wprost.

Filtr walut bierze listę z samych danych, nie ze spisu NBP: nie ma sensu
oferować waluty, której nigdy się nie przeliczało. Wpis trafia do wyniku, gdy
waluta stoi po którejkolwiek stronie przeliczenia.

Poniżej 760 px wiersze stają się kafelkami, więc nagłówków tabeli nie ma w co
kliknąć — sortowanie dostaje wtedy własne pole obok filtra.

**Zestawienie do rozliczenia wyjazdu.** Nad tabelą historii stoi panel eksportu:
tytuł i dwa przyciski, PDF i Excel. Zestawienie obejmuje dokładnie to, co widać po
filtrach — waluta i zakres dat po dacie zdarzenia wyodrębniają jeden wyjazd. Bez
wybranego sortowania idzie chronologicznie; wybrane sortowanie przechodzi do pliku.

Każdy wiersz niesie komplet dowodowy: Lp., datę zdarzenia, kwotę, walutę, kurs,
numer i datę tabeli NBP, wartość w złotych. Pod tabelą sumy dla każdej waluty
i suma końcowa, liczone na groszach jako liczbach całkowitych, z wierszy już
zaokrąglonych — i zdanie mówiące o tej metodzie, żeby audytor sumujący kolumnę
inaczej nie szukał grosza różnicy. Model zestawienia (`zestawienie.ts`) jest wspólny
dla obu formatów, więc PDF i Excel pokazują te same liczby.

*Excel* to prawdziwy .xlsx pisany bez bibliotek (`zip.ts`, `xlsx.ts`): kwoty i kursy
jako liczby, daty jako daty, kurs z pełną dokładnością tabeli, sumy jako formuły
SUMA i SUMA.JEŻELI z zapisaną wartością, zamrożony nagłówek. Plik sprawdzony
niezależnie: openpyxl go czyta, a LibreOffice Calc otwiera i przelicza formuły
do tych samych sum.

*PDF* powstaje przez okno drukowania („Zapisz jako PDF") z osobnego widoku A4:
nagłówek tabeli powtarza się na każdej stronie, podsumowanie nie rozrywa się
między strony, w stopce „Strona X z Y". Na czas drukowania tytuł strony zmienia
się na tytuł zestawienia, bo z niego przeglądarka bierze nazwę pliku. Wydruk jest
zawsze czarno na białym — schemat kolorów wymuszony, bo w motywie ciemnym
przeglądarka malowała marginesy kartki na czarno.

Orientację wybiera się przełącznikiem obok przycisku PDF i program ją zapamiętuje.
Domyślny jest pion: 34 wiersze na stronę wobec 20 w poziomie, więc 200 paragonów
to 6 kartek zamiast 10. Poziom daje szersze kolumny i czcionkę 10 pt zamiast 9 pt.
Każda orientacja to osobna nazwana strona `@page` — przeglądarka bierze rozmiar
kartki z arkusza stylów, więc w oknie drukowania nie trzeba już niczego zmieniać.

**Gdzie to siedzi.** W `localStorage` tej przeglądarki, na tym komputerze —
nigdzie nie jest wysyłane i zniknie razem z danymi witryny. To notatnik
pomocniczy, a nie dokumentacja księgowa; dowodem pozostaje to, co w księgach.
Zawartość pamięci przeglądarki traktujemy jak dane spoza aplikacji: każdy wpis
jest sprawdzany przy odczycie, a uszkodzony odrzucany, żeby nie wywrócił ekranu.
Trzymamy najwyżej 200 ostatnich pozycji.

## Ustawienia wyglądu

Zębatka w prawym górnym rogu otwiera panel: motyw jasny, ciemny albo za systemem,
osiem palet kolorów, osiem krojów pisma i cztery wielkości. Wybór zapamiętuje się
między uruchomieniami.

Każda paleta niesie osobne odcienie dla motywu jasnego i ciemnego, a napis na
wypełnieniu w kolorze wiodącym ma własny token. W motywie ciemnym kolor wiodący
jaśnieje, żeby odcinać się od tła — biały napis by wtedy na nim zniknął, więc
atrament staje się ciemny. Testy w `kontrast.test.ts` liczą stosunek kontrastu
według WCAG dla każdej palety w obu motywach i pilnują progu 4,5.

Panel nie przerysowuje niczego samodzielnie — podmienia wartości tych samych zmiennych
CSS, których używa motyw jasny i ciemny. Dlatego rozmiary pisma są w jednostce względnej,
a nie w pikselach: jedno pokrętło skaluje całą typografię.

Kroje systemowe działają bez pobierania z sieci, co ma znaczenie za firmowym filtrem.

## Logowanie i konta

Wersja w internecie jest zamknięta: każda osoba loguje się własnym
identyfikatorem i hasłem. Sprawdza to serwer, zanim wyda jakikolwiek plik
aplikacji — bez ważnej sesji nie ma ani strony, ani skryptów. Logowanie
sprawdzane w samej przeglądarce dałoby się obejść w minutę.

**Konta.** Pierwsze konto administratora zakłada instalator na serwerze
(później, np. po zapomnianym haśle: `bash /opt/kalkulator/admin.sh <identyfikator>`).
Kolejne osoby dodaje już
administrator w aplikacji, na ekranie „Użytkownicy”: identyfikator, hasło
startowe (losowane), ewentualnie uprawnienia administratora.
Hasło startowe widać tylko raz, przy nadaniu — przy pierwszym logowaniu trzeba
je zmienić na własne; do tego czasu aplikacja pokazuje tylko ekran zmiany hasła,
a serwer odmawia wszelkich czynności na kontach.
Administrator może też nadać nowe hasło startowe, zmienić uprawnienia i usunąć
konto; zawsze zostaje przynajmniej jeden administrator i nikt nie usunie sam
siebie. Każdy zmienia własne hasło w oknie „Konto” (przycisk na dole paska).

**Bez danych osobowych.** Konto to identyfikator, skrót hasła i uprawnienia —
żadnych imion, nazwisk, adresów ani dat. Identyfikator nie musi wskazywać osoby
(np. `biuro2`). Serwer nie prowadzi dziennika logowań.

**Hasła.** Serwer trzyma tylko skróty scrypt z losową solą (32 MiB pamięci na
sprawdzenie, zgodnie z OWASP), w pliku `uzytkownicy.json` w wolumenie Dockera
dostępnym wyłącznie dla kontenera kalkulatora. Hasło musi mieć co najmniej 12 znaków i nie
może zawierać identyfikatora. Po złym haśle serwer odczekuje chwilę; nieistniejące
konto sprawdza tak samo długo jak istniejące, żeby odpowiedź nie zdradzała, które
identyfikatory są w użyciu. Najwyżej dwa sprawdzenia hasła naraz — zasypanie
formularza nie zajmie całego serwera.

**Sesja.** Podpisane ciasteczko (HMAC-SHA256, niedostępne dla skryptów strony):
bez „Zapamiętaj na tym urządzeniu” do zamknięcia przeglądarki, najwyżej 12
godzin; z zaznaczeniem — 30 dni. Podpis obejmuje skrót hasła, więc zmiana
hasła albo usunięcie konta kończy od razu wszystkie sesje tej osoby, a cudzych
nie rusza. Uprawnienia działają od razu, bez ponownego logowania.

**Historia** zostaje w przeglądarce, ale osobno dla każdej osoby — na wspólnym
komputerze każdy widzi tylko swoje przeliczenia. Historia sprzed wprowadzenia
kont przechodzi na pierwszą osobę, która zaloguje się na danym komputerze.

**Wylogowanie** kasuje ciasteczka oraz kopię offline aplikacji, żeby bez sieci
nie otworzyła się już po wylogowaniu.

Bez logowania dostępne są tylko ekran logowania, manifest i ikony — te ostatnie
przeglądarka pobiera bez ciasteczek. Zapytania do API muszą nieść nagłówek
`X-Kalkulator`, którego cudza strona nie dołoży. Wersja jednoplikowa
(`build:artifact`) i serwer deweloperski działają bez logowania.

## Serwer (VPS)

Na serwerze strony wystawia Caddy w Dockerze (`/opt/caddy`), obok n8n.
Kalkulator działa jako osobny kontener `kalkulator` (Node.js, `vps/serwer.ts`)
w tej samej sieci `web`; Caddy kieruje do niego stronę kalkulatora i dokłada
HTTPS — bez HTTPS przeglądarka nie odeśle ciasteczka logowania.

```
przeglądarka ──https──▶ Caddy ──▶ kontener kalkulator:8080 ──▶ /srv/apps/kalkulator (aplikacja)
                                        │
                                        └── wolumen kalkulator_stan (konta, klucz sesji)
```

**Wdrażanie.** GitHub Actions po każdej zmianie na `main` (poza samym `.claude/` i plikami `.md`) buduje aplikację i
serwer, a potem wysyła je jako `deploy`: aplikację do `/srv/apps/kalkulator/`,
serwer do `/srv/apps/kalkulator-serwer/`. Serwer sam zauważa podmianę swojego
pliku i kończy pracę, a Docker uruchamia go od nowa — `deploy` nie potrzebuje
żadnych uprawnień administratora. Sesje przeżywają wdrożenie.

**Instalacja** (jednorazowo, jako root, gdy GitHub wgra już wersję z logowaniem):

```bash
curl -fsSLO https://raw.githubusercontent.com/jedrzejrakowski/Kalkulator-Walut/main/vps/instaluj.sh
bash instaluj.sh
```

Skrypt zapisuje `/opt/kalkulator/docker-compose.yml`, uruchamia kontener, pyta
o identyfikator i hasło pierwszego administratora, a w `/opt/caddy/Caddyfile`
zamienia w bloku kalkulatora `root` + `file_server` na
`reverse_proxy kalkulator:8080` (`vps/caddyfile.py`). Przed zmianą robi kopię,
sprawdza nową konfigurację osobnym Caddy i przeładowuje; gdyby Caddy jej nie
przyjął — przywraca kopię. Nietypowego układu (kalkulator pod ścieżką,
w kilku blokach) nie rusza wcale. Można go uruchomić ponownie.

Kontener działa na koncie bez uprawnień, z systemem plików tylko do odczytu,
bez portów wystawionych na zewnątrz i z limitem pamięci. Konta leżą
w wolumenie Dockera, poza `/srv/apps` — Filebrowser ich nie widzi.

| Co | Polecenie |
|---|---|
| Nowe hasło administratora (np. gdy zapomnisz) | `bash /opt/kalkulator/admin.sh <identyfikator>` |
| Dziennik | `docker logs kalkulator` |
| Odczyt konfiguracji serwera (niczego nie zmienia) | `curl -fsSL https://raw.githubusercontent.com/jedrzejrakowski/Kalkulator-Walut/main/vps/diagnostyka.sh \| bash` |
| Nowszy obraz Node.js | `docker compose -f /opt/kalkulator/docker-compose.yml pull && docker compose -f /opt/kalkulator/docker-compose.yml up -d` |

Próba na własnym komputerze:

```bash
npm run build:vps
STAN=./stan NOWE_HASLO='dlugie-haslo-proby' node dist-vps/serwer.mjs admin admin
STAN=./stan PORT=8080 node dist-vps/serwer.mjs     # http://localhost:8080
```

## Uruchomienie

```bash
npm install
npm run dev            # serwer deweloperski
npm run build          # build produkcyjny do dist/
npm test               # testy logiki
npm run build:artifact # jeden samodzielny plik HTML
npm run build:vps      # serwer na VPS do dist-vps/
```

Ikony powstają ze źródeł SVG w `public/icons`; po zmianie rysunku:

```bash
npm i -D playwright && node scripts/build-icons.mjs && npm uninstall playwright
```

## Instalacja jako aplikacja

Manifest sprawia, że Edge i Chrome rozpoznają kalkulator jako program do zainstalowania —
z własnym oknem, ikoną w menu Start i przejętym paskiem tytułu. Wymaga adresu `https`.

## Struktura

```
src/domain/     logika niezależna od interfejsu
  dates.ts      daty kalendarzowe bez pułapki stref czasowych, święta
  nbp.ts        klient API: lista walut oraz kurs z przejściem A → B
  convert.ts    złożenie wyniku przeliczenia
  grosze.ts     dokładne mnożenie i dzielenie z zaokrągleniem do groszy
  szukaj.ts     dopasowanie waluty do frazy, wspólne dla obu pól
  kalendarz.ts  siatka miesiąca, dni wolne i dzień kursu
  zestawienie.ts model zestawienia: wiersze, sumy per waluta, suma końcowa
  xlsx.ts       zestawienie jako arkusz Excela
  zip.ts        archiwum ZIP z sumą CRC-32, na potrzeby .xlsx
  historia.ts   zapis przeliczeń w pamięci przeglądarki i opis do schowka
  wykres.ts     geometria wykresu: skale, kreski osi, ścieżki
  sesja.ts      kto jest zalogowany i wylogowanie
  konta.ts      zapytania do API kont, hasła startowe
src/components/ interfejs
vps/            serwer na VPS
  ochrona.ts    logowanie, sesje, API kont
  uzytkownicy.ts konta: skróty haseł, zasady, plik na dysku
  serwer.ts     ochrona.ts + wydawanie plików z dist/
  start.ts      uruchomienie i polecenia admin / lista
  instaluj.sh   instalacja na serwerze z Caddy w Dockerze
  caddyfile.py  przestawienie strony kalkulatora w Caddyfile
  admin.sh      konto administratora na serwerze
  diagnostyka.sh odczyt konfiguracji serwera
public/logowanie.html  ekran logowania, samodzielny plik
```

## Zastrzeżenie

Kursy pochodzą bezpośrednio z serwisu NBP. Wynik jest wyliczeniem pomocniczym, nie poradą
podatkową — przy zaliczkach, transakcjach nietypowych i różnicach kursowych obowiązują
zasady właściwe dla danego zdarzenia.
