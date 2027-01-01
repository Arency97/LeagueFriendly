# Changelog — LeagueFriendly

Projekt stosuje **wersjonowanie semantyczne** (`MAJOR.MINOR.PATCH`):
- **`1.0.x` (PATCH)** — poprawki błędów, kalibracje i drobne usprawnienia.
- **`1.x.0` (MINOR)** — nowe funkcje, zakładki i możliwości aplikacji.
- **`x.0.0` (MAJOR)** — duże przebudowy architektury lub przełomowe wydania.

Każde wydanie otrzymuje:
1. Aktualizację numeru `version` w `package.json` (widocznego też na górnym pasku w aplikacji).
2. Wpis w tym pliku z krótką listą zmian (**Dodano** / **Poprawiono** / **Zmieniono**).
3. Opisowy commit oraz adnotowany tag Git (`vX.Y.Z`) wypchnięty na GitHuba.

---

## [1.4.0] — 2027-01-02

### Dodano
- **Kontekstowy pasek `Draft: Kontry & Synergie` w `Lobby & Mecz`** (widoczny automatycznie tylko w fazie wyboru bohaterów — po starcie meczu znika, a jego miejsce zajmuje *Podsumowanie złota z przedmiotów*):
  - **Live dane z `stats2.u.gg`** (`rankings` dla kontr i `champion_duos` dla synergii) z automatycznym wykluczeniem banów i już wybranych postaci oraz cachem w pamięci.
  - **Lewy kafel — Kontry na przeciwnika**: top 5 postaci z najwyższym WR przeciwko wrogowi na Twojej linii (z możliwością przełączenia celu jednym kliknięciem na ikonkę innego przeciwnika).
  - **Prawy kafel — Synergie z Twoim teamem**: top 5 postaci pod Twoją rolę z najlepszym duo WR z wybranym sojusznikiem (dla ADC szuka pod Supporta, dla Mid/Top pod Junglera itd., z przełącznikiem sojusznika). Kliknięcie dowolnej proponowanej postaci od razu otwiera jej build i runy.
  - **Przełącznik podglądu w Trybie Demo** (`Podgląd: Wybór bohaterów` / `Podgląd: W trakcie gry`), żeby można było obejrzeć oba widoki bez uruchamiania LoL-a.

---

## [1.3.8] — 2027-01-01

### Dodano
- **Przywrócono Tryb Demo** (przycisk **Demo** w górnym pasku + przełącznik w menu tray), z zachowaniem wszystkich poprawek z `v1.3.6` i `v1.3.7` (czyste karty graczy, brak `NA` przy Master/GM/Challenger, auto-rola w Meta, brak domyślnie wybranej postaci w `Meta & Buildy` oraz przykładowe itemy z trinketem i 7. slotem ADC w podglądzie `Po grze`).

---

## [1.3.7] — 2027-01-01

### Dodano
- **Automatyczny wybór Twojej roli w zakładce `Meta & Buildy`** — gdy wchodzisz do wyboru bohaterów lub meczu jako ADC / Mid / Top / Jungle / Support / ARAM, lista automatycznie przełącza się na Twoją rolę (nadal możesz ręcznie kliknąć dowolną inną).
- **Wykrywanie ukrytych butów ADC (7. slot Role Quest) przez live `moveSpeed`** — obejmuje także `Lekko Magiczne Obuwie (2422)`, buty ulepszone bezpośrednio wewnątrz ukrytego slotu oraz kupione dopiero po ukończeniu questa (Live Client Data API nadal zwraca `activePlayer.championStats.moveSpeed`).

### Poprawiono
- **Usunięto dopisek `NA` przy rangach `MASTER`, `GRANDMASTER` i `CHALLENGER`** — w `LobbyView`, `lcuClient.ts` oraz `riotApi.ts` pokazywana jest teraz wyłącznie czysta nazwa rangi.

### Zmieniono
- **Wyczyszczono karty graczy w `Lobby & Mecz`** — usunięto tag `#numer` obok nicku oraz błędną linię statystyk (`WR / KDA / CS/m / Wiz/m`). Zostały przejrzyste: nick, postać, czary, ranga, poziom konta i tagi stylu gry.

---

## [1.3.6] — 2027-01-01

### Poprawiono
- **Naprawiono brakujące przedmioty w zakładce `Po grze`** — LCU `/lol-end-of-game/v1/eog-stats-block` przekazuje ekwipunek w polu `player.items` (a nie w `stats.ITEM0..ITEM5`). Dodano `extractEogPlayerItems(...)` (obsługuje `items[]`, opcjonalny 7. slot `roleBoundItem` dla butów z questa roli z Sezonu 16, trinket oraz fallback do `/lol-match-history/v1/games/{gameId}` i starych pól `ITEM0..ITEM6`). Widok `AfterGameView` wyświetla teraz 6 głównych slotów, opcjonalny 7. slot ze złotą ramką i trinket na końcu.

### Usunięto
- **Całkowicie usunięto Tryb Demo** (przycisk w górnym pasku, opcję w trayu, `demoData.ts`, `toggleDemoMode` i wzmianki w interfejsie). Podgląd nakładki `Tab` (5s) w Ustawieniach działa nadal samodzielnie na przykładowych kwotach do kalibracji.

---

## [1.3.5] — 2027-01-01

### Poprawiono
- **Zapamiętywanie butów ADC z 7. slotu (Role Quest, Sezon 16)** — oficjalne Live Client Data API (port 2999) nie zwraca butów przeniesionych do specjalnego slotu po ukończeniu questa roli bota. Dodano `AdcQuestBootMemory` w `liveClientApi.ts`, dzięki czemu potwierdzone buty ADC zostają uwzględnione zarówno w oznaczaniu posiadanych przedmiotów w `StickyMatchBar`, jak i w sumie złota pod `Tab` (oraz obsługę mapowania butów Tier 3 → Tier 2 w pasku buildu, bez podwójnego zliczania i z ignorowaniem cofniętych zakupów w sklepie).

### Zmieniono
- **Usunięto zbędny przełącznik `Flash [D] / [F]` z nagłówka nakładki w grze (`Ctrl + Z`)** — w trakcie meczu i tak jest zablokowany, więc nie zaśmieca już paska (zostaje dostępny w głównym oknie i Ustawieniach przed grą).
- **Dodano etykietę `Rozmiar` (PL) / `Size` (EN)** obok presetów `S / M / L` w nagłówku nakładki.

---

## [1.3.4] — 2027-01-01

### Poprawiono
- **Przesunięto i zmniejszono etykiety złota na nakładce `Tab`** — mieszczą się teraz w wolnym pasku nad trinketem po lewej stronie i na lewo od linii podziału, więc nie zasłaniają już trinketu ani czarów przywoływacza przeciwników (`topVh` `30.1 + slot * 7.1`, mniejsza czcionka i węższa pigułka).

### Zmieniono
- **Ekran `Meta & Buildy` startuje bez domyślnie wybranej postaci** — skupia się na pełnej liście Meta (`max-h-[calc(100vh-215px)]`) i pokazuje build dopiero po kliknięciu postaci lub najechaniu na nią (hoverze) w wyborze bohaterów. Dodano przycisk zamknięcia podglądu buildu (`X`), żeby łatwo wrócić do samej listy Meta.
- **Zablokowano przełącznik `Flash [D] / [F]` po fazie wyboru bohaterów** (`GameStart` / `InProgress` / `Reconnect` / aktywne Live Client Data API) we wszystkich miejscach (górny pasek, nakładka `Ctrl + Z`, panel buildu, Ustawienia oraz zabezpieczenie w backendzie IPC).

---

## [1.3.3] — 2027-01-01

### Poprawiono
- **Naprawiono zamienione strony złota i kolory drużyn, gdy grasz po czerwonej stronie mapy (`CHAOS`)**:
  - W głównym oknie i nakładce `Ctrl + Z` (**Podsumowanie złota z przedmiotów**) lewa strona (niebieska) to teraz zawsze **Twoja drużyna**, a prawa (czerwona) to **Przeciwnicy** — spójnie z kartami 5v5 poniżej.
  - Na nakładce **`Tab`** pozycje zostają jak w tabeli LoL-a (lewo = `ORDER`, prawo = `CHAOS`), ale kolory strzałek i kwot dopasowują się do tego, która strona jest **Twoją drużyną (niebieski)**, a która **wrogą (czerwony)**.
  - Ręczne zamiany linii (`⇅` / `↑` / `↓`) mapują się poprawnie na właściwą drużynę także po stronie `CHAOS`.

---

## [1.3.2] — 2027-01-01

### Zmieniono
- Usunięto licznik przedmiotów (`6`/`7`) obok etykiety **`BUILD`** w przypiętym pasku `StickyMatchBar` — zostało samo czytelne `BUILD`.

---

## [1.3.1] — 2027-01-01

### Poprawiono
- **Pełne etykiety ról zamiast uciętego `TO`** na ikonkach zastępczych w Champ Select (zanim gracz wybierze postać) — teraz `IconImg` mieści do 4 znaków, a skróty w całej aplikacji są ujednolicone do **`TOP` / `JNG` / `MID` / `ADC` / `SUPP`** (oraz `ARAM`).

---

## [1.3.0] — 2027-01-01

### Dodano
- **Pełna dwujęzyczność `PL / EN`** (przygotowanie pod akceptację Riot Games):
  - Szybki przełącznik **`PL | EN`** jednym kliknięciem na górnym pasku oraz w **Ustawieniach** (Polski domyślnie).
  - Przetłumaczony cały interfejs (nawigacja, lobby, nakładka `Ctrl + Z`, pasek `StickyMatchBar`, meta, buildy, ekran po grze, ustawienia, baner podglądu `Tab`, menu w zasobniku systemowym tray).
  - Dynamiczne tłumaczenie tagów stylu gry (*Maszyna do farmy* ↔ *CS Machine*, *Mistrz wizji* ↔ *Vision Master*, *Często ginie* ↔ *High Deaths* itd.) oraz **Data Dragon** (`pl_PL` ↔ `en_US`, włącznie z nazwami odłamków statystyk).

---

## [1.2.0] — 2027-01-01

### Dodano
- **Przypięty pasek szybkiego podglądu w grze (`StickyMatchBar`)** — widoczny na samej górze **każdej zakładki** (zarówno w głównym oknie, jak i w nakładce `Ctrl + Z`) podczas aktywnej gry i w Trybie Demo:
  - **Ikona Twojej postaci** (z oznaczeniem roli; kliknięcie przenosi do pełnego buildu),
  - **Finalny build w kolejności** — **6 najpopularniejszych przedmiotów** (dla **ADC 7 przedmiotów**, pobieranych na żywo z `u.gg`) z zielonym znacznikiem przy itemkach, które masz już w ekwipunku,
  - **Kolejność maxowania skilli (`Q › W › E`)** bez rozbicia na poziomy.
- Obsługę **7. przedmiotu dla ADC** (`seventhItemOptions`) w `metaProvider.ts` (sortowanie opcji po popularności).

---

## [1.1.1] — 2027-01-01

### Poprawiono
- **Nakładka `Ctrl + Z` uruchamia się teraz wyłącznie podczas aktywnej gry League of Legends** (lub w **Trybie Demo**) — poza grą działa tylko główne okno aplikacji.
- **`Ctrl + Z` nie przechwytuje już systemowego skrótu „Cofnij” w Windows / przeglądarce / Discordzie**, gdy nie jesteś w grze (`tabTracker` reaguje sprzętowo tylko na okna `League of Legends (TM) Client` i `LeagueFriendly Overlay`, a `globalShortcut` rejestruje się tylko w Trybie Demo).
- Po zakończeniu meczu nakładka zamyka się automatycznie, a przycisk `Ctrl+Z` na górnym pasku jest wyszarzony poza grą z czytelną podpowiedzią.

---

## [1.1.0] — 2027-01-01

### Dodano
- **Podświetlanie następnej umiejętności na żywo** w zakładce **Build & Runy** (Live Client Data API `activePlayer.level` + `abilities`): gdy masz nieprzydzielony punkt umiejętności, pasek wyświetla świecącą plakietkę **`TERAZ DODAJ (Poz. X): [Q/W/E/R]`** i podświetla odpowiedni poziom w siatce 1–18 (z automatycznym ładowaniem buildu dla Twojej aktualnej postaci).
- **Poziom konta (`Poz. X`) pod rangą** dla każdego gracza (z wyróżnieniem niskich kont `< 55 lvl` na bursztynowo — przydatne szczególnie przy `Unranked`).
- **Ręczne zamienianie linii (swapy)** na kartach 5v5: przycisk zamiany **`⇅`** (kliknij dwóch graczy w tej samej drużynie), strzałki **`↑`/`↓`** oraz przycisk **„Resetuj układ”**. Zamiana aktualizuje jednocześnie karty 5v5 **oraz nakładkę złota pod `Tab`**.
- Automatyczne czyszczenie starych paczek `.exe` i `.blockmap` w folderze `release/` przed każdym nowym buildem (`scripts/clean-release.js`).

### Poprawiono
- **Kanoniczne parowanie linii `TOP → JGL → MID → ADC → SUP`** w lobby, ekranie ładowania i trakcie gry (w tym automatyczne wykrywanie junglera po Smite oraz krzyżowe dopasowanie ról z Live Client Data API).
- **Znacznie czytelniejsza nakładka złota pod `Tab`**: wysoki kontrast na ciemnym nieprzezroczystym tle z wyraźnym cieniem i grubszym fontem, **bez znaków `+` i `-`** — wyświetlana jest wyłącznie różnica złota w kolorze prowadzącej drużyny (niebieski `◀` / czerwony `▶`).

---

## [1.0.1] — 2027-01-01

### Dodano
- Pełne dostosowywanie wielkości nakładki **`Ctrl + Z`**: szybkie presety **`S` / `M` / `L`** w nagłówku nakładki, uchwyt do przeciągania w prawym dolnym rogu oraz suwaki **Szerokość** i **Wysokość nakładki** w Ustawieniach (rozmiar zapisuje się automatycznie).
- Szybki przełącznik **`Flash [D] [F]`** bezpośrednio na górnym pasku nakładki `Ctrl + Z`.

### Poprawiono
- **`Ctrl + Z` działa teraz zawsze i wszędzie** — niezależnie od tego, czy okno aplikacji na drugim ekranie jest pod spodem, zminimalizowane czy ukryte do traya. Połączono sprzętowy nasłuch Win32 (`GetAsyncKeyState`, działa nawet gdy gra przechwytuje skróty) z `globalShortcut` (debounce `350 ms`) i podniesiono priorytet okna (`screen-saver`, `moveTop`, wyśrodkowanie na monitorze z grą).
- Domyślny rozmiar nakładki zwiększono do **`1080×820`** i zagęszczono karty 5v5 w trybie `compact`, dzięki czemu wszyscy 10 graczy + podsumowanie złota mieszczą się **bez scrollowania**.
- Rozwiązywanie prawdziwych **Riot ID (`Nick#Tag`)** dla wszystkich graczy podczas scoutingu w trakcie gry (zamiast `Gracz 1..10`).

---

## [1.0.0] — 2027-01-01

Pierwsze pełne wydanie **LeagueFriendly** — zgodne z zasadami Riot Games.

### Dodano
- Aplikację desktopową na drugi monitor / pod grę (ciemny styl Hextech-Obsidian) z opcją ukrycia do zasobnika systemowego (tray) w Ustawieniach.
- Chowaną nakładkę w grze przełączaną skrótem **`Ctrl + Z`** (konfigurowalnym) oraz klawiszem `ESC`.
- Nakładkę różnicy złota z przedmiotów nad tabelą wyników **`Tab`** (wyliczanej wyłącznie z widocznych itemków przez Live Client Data API `127.0.0.1:2999`).
- Pobieranie live mety i buildów z **`u.gg`** (`stats2.u.gg`) z 6-godzinnym cache i fallbackiem oraz ikony postaci, czarów, przedmiotów, run i odłamków z **Data Dragon / CommunityDragon**.
- Automatyczny i ręczny (1-klik) import run, czarów przywoływacza oraz zestawu przedmiotów do sklepu pod nazwą **`LeagueFriendly: [nazwa postaci]`**.
- Obsługę **Riot Developer API** (`ACCOUNT-V1`, `LEAGUE-V4`, `MATCH-V5`, `SPECTATOR-V5`, `CHAMPION-MASTERY-V4`) z limiterem zapytań, cache'em meczów i przyciskiem *Testuj klucz* w Ustawieniach.
- Analizę i tagi stylu gry (m.in. *Maszyna do farmy*, *Mistrz wizji*, *Słaba wizja*, *Często ginie*, *Bezpieczny gracz*, *OTP / Main*, *Seria wygranych/porażek*, *Agresywny*, *Pierwsza krew*).
- Zwięzły ekran podsumowania po grze (bez zbędnych porównań farmy/KDA na rangach).
- Błyskawiczny przełącznik **`Flash [D] [F]`** na górnym pasku oraz przy czarach w buildzie (także w `Ctrl + Z`), z natychmiastową podmianą czarów w Champ Select.
- Tryb **Demo** oraz 5-sekundowy **podgląd nakładki Tab** do kalibracji bez uruchamiania gry.
- Własną ikonę (`build/icon.png` / `build/icon.ico`) oraz paczki Windows `.exe` (**Setup** NSIS + **Portable**).
- Dynamiczny znacznik wersji (`v1.0.0`) w pasku tytułowym aplikacji oraz niniejszy `CHANGELOG.md`.

### Poprawiono
- Pozycjonowanie i skalowanie nakładki **`Tab`** dla rozdzielczości **1080p / 2K / 4K** (`PER_MONITOR_AWARE_V2`, `screen.screenToDipRect`, współrzędne `vh` oraz suwak *Odstęp wierszy (HUD)*).
- Wyświetlanie rang w trakcie gry dzięki auto-wykrywaniu regionu (`EUN1` / `EUW1` itd.) i 3-warstwowemu scoutingowi (*LCU gameflow session → Spectator V5 → Live Client Data API*).
