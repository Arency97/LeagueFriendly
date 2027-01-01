# LeagueFriendly

Lekka aplikacja towarzysząca i nakładka do **League of Legends** zbudowana w stylu Facecheck / Porofessor — zaprojektowana w 100% zgodnie z zasadami Riot Games (wyłącznie oficjalne **LCU API**, **Live Client Data API** na porcie `2999`, **Riot Developer API** oraz **Data Dragon / CommunityDragon**).

## Główne funkcje
- **Lobby & Live Scouting 5v5**:
  - Rangi, dywizje, LP, win rate oraz **style gry** (np. *Maszyna do farmy*, *Mistrz wizji*, *Słaba wizja*, *Często ginie*, *Bezpieczny gracz*, *OTP / Main*, *Seria wygranych/porażek*, *Agresywny*, *Pierwsza krew*).
  - **Zgodność z Riot Games**: w kolejce Ranked Solo/Duo ukryte nicki w Champ Select nie są ujawniane; po starcie meczu (ekran ładowania / gra) 3-warstwowy scouting (**LCU gameflow session → Spectator V5 → Live Client Data API**) pobiera składy i rangi wszystkich 10 graczy.
- **Live meta i buildy z `u.gg`**:
  - Tier list (Top, Jungle, Mid, ADC, Support, ARAM) z cache i automatycznym fallbackiem.
  - Automatyczny i ręczny (1-klik) import run, czarów przywoływacza oraz zestawów przedmiotów do sklepu pod nazwą **`LeagueFriendly: [nazwa postaci]`**.
- **Błyskawiczny przełącznik `Flash D / F`**:
  - Dostępny jednym kliknięciem na górnym pasku aplikacji, w panelu buildu (także w nakładce `Ctrl + Z`) oraz w Ustawieniach — w ekranie wyboru bohaterów od razu podmienia czary w kliencie LoL.
- **Nakładka w grze (`Ctrl + Z`)**:
  - Domyślnie ukryta, wywoływana i chowana skrótem klawiszowym (`Ctrl + Z` lub `ESC`).
- **Nakładka złota z przedmiotów nad tabelą wyników (`Tab`)**:
  - Skalowana niezależnie od rozdzielczości (**1080p / 2K / 4K**, DPI-aware `PER_MONITOR_AWARE_V2`).
  - Wylicza złoto wyłącznie z widocznych itemków w ekwipunku przez oficjalne Live Client Data API.
  - Możliwość kalibracji w **Ustawieniach**: *Offset Y*, *Skala* i *Odstęp wierszy (HUD)* + przycisk podglądu 5s.
- **Zwięzły ekran po grze** (bez zbędnych porównań farmy/KDA na rangach).
- **Pełna dwujęzyczność `PL / EN`** — przełącznik jednym kliknięciem na górnym pasku i w Ustawieniach (UI, tagi stylu gry, menu w trayu oraz dane Data Dragon `pl_PL` / `en_US`).
- **Okno desktopowe na drugi monitor** (z opcją ukrycia do traya w Ustawieniach).

## Uruchomienie i budowanie
```powershell
npm.cmd install
npm.cmd run dev          # tryb deweloperski
npm.cmd start            # uruchomienie zbudowanej aplikacji
npm.cmd run dist         # budowanie instalatora NSIS + Portable (.exe) w release/
```

## Uwaga prawna
LeagueFriendly isn't endorsed by Riot Games and doesn't reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games, and all associated properties are trademarks or registered trademarks of Riot Games, Inc.
