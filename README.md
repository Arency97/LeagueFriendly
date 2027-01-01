# LeagueFriendly

**Lightweight, ad-free desktop companion and in-game overlay for League of Legends — built with 100% Riot Games policy compliance.**  
**Lekka, pozbawiona reklam aplikacja towarzysząca i nakładka do League of Legends — w 100% zgodna z zasadami Riot Games.**

[English](#english) • [Polski](#polski)

---

## English

**LeagueFriendly** is a Windows desktop companion and in-game overlay for **League of Legends** featuring a clean dark Hextech-Obsidian interface, full **English / Polish (`EN / PL`)** localization, live `u.gg` meta/builds/counters/synergies, and zero clutter or ads.

Built with **Electron**, **React**, **TypeScript**, and **Tailwind CSS**.

### Key Features (`v1.4.0`)

- **Lobby & Live 5v5 Scouting**
  - Displays player ranks (clean formatting without `NA` on `MASTER` / `GRANDMASTER` / `CHALLENGER`), account levels (with low-level `<55` highlight), and playstyle tags (*CS Machine*, *Vision Master*, *Low Vision*, *High Deaths*, *Safe Player*, *OTP / Main*, *Win/Loss Streak*, *Aggressive*, *First Blood*).
  - Automatic lane ordering (`TOP → JNG → MID → ADC → SUPP`) with manual lane-swap controls synchronized with the `Tab` gold overlay.
  - Respects Riot Games privacy rules: hidden Ranked Solo/Duo players in Champion Select are **never** unmasked. Once a match begins, a 3-layer scouting pipeline (**LCU gameflow session → Spectator V5 → Live Client Data API**) populates all 10 players.
- **Contextual Draft Helper (`Counters & Synergies`)**
  - Automatically appears at the top of `Lobby & Match` during Champion Select (and disappears once the match begins, making room for the live item-gold bar).
  - Shows live **top 5 counters** against the enemy pick and **top 5 role-matched synergies** with your ally pick from `stats2.u.gg`, excluding banned and already-selected champions.
  - Click enemy/ally avatars to switch targets, or click any recommended champion to open its full build immediately.
- **Live `u.gg` Meta, Builds & Auto-Import**
  - Role-aware tier lists (`Top`, `Jungle`, `Mid`, `ADC`, `Support`, `ARAM`) with 6-hour caching and automatic fallback.
  - Automatically switches `Meta & Builds` to your assigned role in Champion Select / in-game, and starts meta-focused with no preselected champion until you hover/pick or click one.
  - Automatic and 1-click import of **runes**, **summoner spells**, and **shop item sets** named **`LeagueFriendly: [Champion]`**.
- **Pinned In-Game Match Quick Bar**
  - Always visible across all tabs during a match: **champion icon → final build order (6 items, or 7 for ADC) → `Q › W › E` skill max order**.
  - Live owned-item checkmarks via the Live Client Data API, including **Season 16 ADC 7th-slot Role Quest boots** tracking (remembered ownership + live `moveSpeed` confirmation + Tier 3 → Tier 2 recognition).
- **Live Skill-Up Indicator**
  - Tracks your live champion level and spent ability points during a match and highlights which skill to level up next (`LEVEL UP NOW`).
- **Toggleable In-Game Overlay (`Ctrl + Z`)**
  - Hidden by default so nothing permanently obstructs your screen. Active **strictly during an ongoing LoL match** (so `Ctrl + Z` never hijacks Windows Undo outside the game).
  - Freely resizable via `Size: S / M / L` presets, bottom-right drag grip, or Settings sliders (`Ctrl + Z` or `ESC` to hide).
- **Scoreboard Item-Gold Overlay (`Tab`)**
  - Click-through, DPI-aware (`PER_MONITOR_AWARE_V2`) overlay scaled independently of resolution (**1080p / 2K / 4K**).
  - Calculated strictly from visible inventory items via Riot's official Live Client Data API.
  - Ally Blue / Enemy Red color coding accurate on both sides of the map (`ORDER` and `CHAOS`), positioned cleanly above trinkets without covering enemy summoner spells.
  - Calibrate `Offset Y`, `Scale`, and `Row Gap` in **Settings** with a standalone 5-second preview button.
- **Instant `Flash [D] / [F]` & `PL / EN` Toggles**
  - 1-click Flash slot switch (automatically locked after Champion Select so it cannot be toggled mid-game).
  - Full bilingual **English / Polish** interface, playstyle tags, system tray menu, and Data Dragon game data (`en_US` / `pl_PL`).
- **Concise After-Game Summary**
  - Clean post-game match recap with KDA, CS, damage, vision, gold, and all item slots (6 main items, trinket, and Season 16 role-bound 7th slot) — intentionally **no** CS/KDA rank-comparison charts.
- **Second-Monitor Desktop App & System Tray**
  - Desktop window enabled by default with a Settings toggle to hide to the system tray while in-game overlays keep running in the background.

### Riot Games Policy Compliance & APIs Used

LeagueFriendly uses **only** official, documented APIs and read-only public data sources:

| Source | Purpose |
| --- | --- |
| **Riot Developer API** (`ACCOUNT-V1`, `LEAGUE-V4`, `MATCH-V5`, `SPECTATOR-V5`, `CHAMPION-MASTERY-V4`, `SUMMONER-V4`) | Optional player lookup for ranks, levels, recent matches, and active games. **No API keys are hardcoded or bundled** in source code or release binaries. |
| **League Client Update (LCU) API** | Local authenticated client integration for Champion Select state, rune/spell/item-set import, and end-of-game stats. |
| **Live Client Data API (`127.0.0.1:2999`)** | Official read-only in-game data for live item gold, owned items, champion level, ability levels, and move speed. |
| **Data Dragon & CommunityDragon** | Static champion, item, rune, stat shard, and summoner spell assets & icons. |
| **`stats2.u.gg`** | Live meta tier lists, builds, counters (`rankings`), and synergies (`champion_duos`). |

**Strict guarantees:**
- Does **not** read game memory or inject/hook into DirectX.
- Does **not** unmask hidden players in Ranked Solo/Duo Champion Select.
- Does **not** automate gameplay or provide prohibited competitive advantages.
- Does **not** contain or commit any Riot API keys (`settings.json` stays strictly local on the user's machine).

### Download & Setup (Windows)

Grab the latest release from [GitHub Releases](https://github.com/Arency97/LeagueFriendly/releases):

- **`LeagueFriendly-Portable-1.4.0.exe`** *(recommended for quick testing)* — standalone executable, no installation required.
- **`LeagueFriendly Setup 1.4.0.exe`** — standard Windows installer with Start Menu & Desktop shortcuts.

**Quick notes:**
1. Set League of Legends Video mode to **Borderless** (or Windowed) so the `Ctrl + Z` and `Tab` overlays render properly over the game.
2. Because test builds are unsigned, Windows SmartScreen may show a *"Windows protected your PC"* dialog — click **More info → Run anyway**.
3. Core features work out of the box with no API key required. *(An optional Riot Developer API key can be entered in **Settings** for extended rank/match lookups.)*
4. Use the **`Demo`** button in the top bar (with `Preview: Champ Select` / `Preview: In Game`) to inspect the UI without launching League of Legends.

### Development & Build

```powershell
npm.cmd install
npm.cmd run dev          # development mode
npm.cmd run typecheck    # TypeScript checks (renderer + main)
npm.cmd start            # run built app
npm.cmd run dist         # build NSIS installer + Portable .exe in release/
node scripts/verify-core.js  # run live core verification checks
```

---

## Polski

**LeagueFriendly** to aplikacja towarzysząca i nakładka do **League of Legends** na system Windows — w ciemnym, czytelnym stylu Hextech-Obsidian, bez reklam i z pełną obsługą dwóch języków (**Polski / English `PL / EN`**).

Zbudowana w technologiach **Electron**, **React**, **TypeScript** oraz **Tailwind CSS**.

### Najważniejsze funkcje (`v1.4.0`)

- **Lobby & Live Scouting 5v5**
  - Wyświetla rangi (czyste nazwy bez dopisku `NA` przy `MASTER` / `GRANDMASTER` / `CHALLENGER`), poziom konta (z wyróżnieniem niskich poziomów `<55`) oraz tagi stylu gry (*Maszyna do farmy*, *Mistrz wizji*, *Słaba wizja*, *Często ginie*, *Bezpieczny gracz*, *OTP / Main*, *Seria wygranych/porażek*, *Agresywny*, *Pierwsza krew*).
  - Automatyczne ustawienie linii (`TOP → JNG → MID → ADC → SUPP`) z opcją ręcznej zamiany graczy zsynchronizowaną z nakładką `Tab`.
  - Pełna zgodność z zasadami Riot Games: ukryte nicki w ekranie wyboru bohaterów na **Ranked Solo/Duo nigdy nie są ujawniane**. Po starcie meczu 3-warstwowy scouting (**LCU gameflow session → Spectator V5 → Live Client Data API**) pobiera składy i rangi wszystkich 10 graczy.
- **Kontekstowy pasek `Draft: Kontry & Synergie`**
  - Pojawia się automatycznie na górze zakładki `Lobby & Mecz` podczas fazy wyboru bohaterów (a po starcie meczu znika, ustępując miejsca paskowi *Złoto z przedmiotów*).
  - Pokazuje na żywo z `stats2.u.gg` **top 5 kontr** na pickniętego przeciwnika oraz **top 5 synergii** pod Twoją rolę z wybranym sojusznikiem — z wykluczeniem banów i już wybranych postaci.
  - Kliknięcie awatarów przełącza sprawdzanego wroga / sojusznika, a kliknięcie proponowanej postaci od razu otwiera jej build.
- **Live meta, buildy z `u.gg` i auto-import**
  - Tier listy dla ról `Top`, `Jungle`, `Mid`, `ADC`, `Support`, `ARAM` z cachem (6h) i automatycznym fallbackiem.
  - Zakładka `Meta & Buildy` automatycznie przełącza się na Twoją rolę w Champ Select / meczu i startuje bez domyślnie wybranej postaci (skupiona na liście mety, aż najedziesz lub klikniesz bohatera).
  - Automatyczny oraz ręczny (1 klik) import **run**, **czarów przywoływacza** i **zestawów przedmiotów** do sklepu pod nazwą **`LeagueFriendly: [nazwa postaci]`**.
- **Przypięty pasek meczu (we wszystkich zakładkach)**
  - W trakcie gry zawsze widać na górze: **ikonę postaci → finalny build w kolejności (6 itemów, dla ADC 7) → kolejność maksowania skilli (`Q › W › E`)**.
  - Oznaczanie posiadanych przedmiotów na żywo, w tym rozpoznawanie **butów ADC z ukrytego 7. slotu (Quest roli, Sezon 16)** (pamięć zakupów + potwierdzenie przez live `moveSpeed` + mapowanie butów Tier 3 → Tier 2).
- **Podświetlanie umiejętności na żywo**
  - Odczytuje aktualny poziom i rozdane punkty umiejętności przez oficjalne Live Client Data API i podpowiada, w co dodać punkt (`TERAZ DODAJ`).
- **Chowana nakładka w grze (`Ctrl + Z`)**
  - Domyślnie ukryta — nie zasłania ekranu. Działa **wyłącznie podczas aktywnego meczu LoL** (nie przechwytuje `Ctrl + Z` w Windowsie poza grą).
  - Płynna zmiana rozmiaru: presety `Rozmiar: S / M / L`, chwytak w prawym dolnym rogu lub suwaki w Ustawieniach (`Ctrl + Z` / `ESC`, aby ukryć).
- **Nakładka różnicy złota z przedmiotów pod `Tab`**
  - Przezroczysta na kliknięcia, skalowana niezależnie od rozdzielczości (**1080p / 2K / 4K**, DPI-aware `PER_MONITOR_AWARE_V2`).
  - Liczona wyłącznie z widocznych itemków w ekwipunku przez oficjalne Live Client Data API.
  - Kolory zgodne z tabelą wyników (Niebieski = Twoja drużyna, Czerwony = Przeciwnicy) po obu stronach mapy (`ORDER` i `CHAOS`), ułożona czysto nad trinketami i bez zasłaniania czarów przywoływacza.
  - Kalibracja w **Ustawieniach**: *Offset Y*, *Skala*, *Odstęp wierszy (HUD)* + niezależny przycisk podglądu 5s.
- **Szybkie przełączniki `Flash [D] / [F]` oraz `PL / EN`**
  - Zmiana klawisza Flasha jednym kliknięciem (automatycznie blokowana po fazie wyboru bohaterów, żeby nie przełączyć jej w trakcie gry).
  - Pełna dwujęzyczność **Polski / English** (interfejs, tagi stylu gry, menu w zasobniku tray oraz dane Data Dragon `pl_PL` / `en_US`).
- **Zwięzłe podsumowanie `Po grze`**
  - Czytelny ekran wyników z KDA, CS, obrażeniami, wizją, złotem i wszystkimi slotami przedmiotów (6 głównych, trinket oraz opcjonalny 7. slot z questa roli) — celowo **bez** porównań farmy/KDA na rangach.
- **Okno na drugi monitor i tryb tray**
  - Okno desktopowe domyślnie włączone, z opcją ukrycia do zasobnika systemowego w Ustawieniach (nakładki w grze działają dalej w tle).

### Zgodność z zasadami Riot Games i używane API

LeagueFriendly korzysta **wyłącznie** z oficjalnych, udokumentowanych API oraz publicznych źródeł statycznych:

| Źródło | Zastosowanie |
| --- | --- |
| **Riot Developer API** (`ACCOUNT-V1`, `LEAGUE-V4`, `MATCH-V5`, `SPECTATOR-V5`, `CHAMPION-MASTERY-V4`, `SUMMONER-V4`) | Opcjonalny podgląd rang, poziomów, ostatnich meczów i trwających gier. **Żaden klucz API nie jest zapisany** w kodzie źródłowym ani w plikach `.exe`. |
| **League Client Update (LCU) API** | Lokalna, autoryzowana integracja z klientem LoL (wybór bohaterów, import run/czarów/item setów, podsumowanie po grze). |
| **Live Client Data API (`127.0.0.1:2999`)** | Oficjalne lokalne API tylko do odczytu (złoto z przedmiotów, ekwipunek, poziom postaci, skille, prędkość ruchu). |
| **Data Dragon & CommunityDragon** | Oficjalne zasoby i ikonki postaci, przedmiotów, run, odłamków oraz czarów. |
| **`stats2.u.gg`** | Aktualna meta, buildy, kontry (`rankings`) oraz synergie (`champion_duos`). |

**Gwarancje zgodności:**
- **Nie** odczytuje pamięci gry ani **nie** wstrzykuje się w DirectX.
- **Nie** ujawnia ukrytych graczy w ekranie wyboru bohaterów na **Ranked Solo/Duo**.
- **Nie** automatyzuje rozgrywki.
- **Nie** przechowuje ani nie wysyła do GitHuba żadnych kluczy Riot API (`settings.json` zostaje wyłącznie lokalnie u użytkownika).

### Pobieranie i konfiguracja (Windows)

Pobierz najnowszą wersję z zakładki [GitHub Releases](https://github.com/Arency97/LeagueFriendly/releases):

- **`LeagueFriendly-Portable-1.4.0.exe`** *(polecane do testów)* — wersja przenośna bez instalacji.
- **`LeagueFriendly Setup 1.4.0.exe`** — klasyczny instalator Windows ze skrótem na pulpicie i w menu Start.

**Wskazówki:**
1. Ustaw w League of Legends tryb obrazu **Bez ramek (Borderless)** lub **W oknie**, aby nakładki `Ctrl + Z` i `Tab` wyświetlały się nad grą.
2. Ponieważ buildy testowe nie mają płatnego certyfikatu, Windows SmartScreen może wyświetlić ostrzeżenie — kliknij **Więcej informacji → Uruchom mimo to**.
3. Podstawowe funkcje działają od razu bez podawania klucza API. *(Opcjonalny klucz Riot Developer API można wpisać w **Ustawieniach**.)*
4. Przycisk **`Demo`** na górnym pasku (z przełącznikiem `Podgląd: Wybór bohaterów` / `Podgląd: W trakcie gry`) pozwala obejrzeć działanie aplikacji bez uruchamiania gry.

### Uruchomienie i budowanie

```powershell
npm.cmd install
npm.cmd run dev          # tryb deweloperski
npm.cmd run typecheck    # sprawdzanie typów TypeScript
npm.cmd start            # uruchomienie zbudowanej aplikacji
npm.cmd run dist         # budowanie instalatora NSIS + Portable (.exe) w release/
node scripts/verify-core.js  # uruchomienie testów rdzenia i live endpointów
```

---

## Legal Disclaimer / Uwaga prawna

LeagueFriendly isn't endorsed by Riot Games and doesn't reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games, and all associated properties are trademarks or registered trademarks of Riot Games, Inc.
