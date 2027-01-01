import { PlaystyleTag } from './types';

export type AppLang = 'pl_PL' | 'en_US';

export interface Translations {
  localeCode: string;
  nav: {
    lobby: string;
    meta: string;
    after: string;
    settings: string;
    tipsTitle: string;
    tipOverlay: string;
    tipTab: string;
    startingApp: string;
  };
  titleBar: {
    waitingLol: string;
    demoTooltip: string;
    flashTooltip: string;
    flashLockedTooltip: string;
    overlayOpenTooltip: (hotkey: string) => string;
    overlayDisabledTooltip: string;
    minimize: string;
    maximize: string;
    hideToTray: string;
    phases: Record<string, string>;
  };
  overlay: {
    tabLobby: string;
    tabBuild: string;
    tabMeta: string;
    flashTooltip: string;
    sizeLabel: string;
    sizeTooltip: string;
    hideTooltip: string;
    resizeGripTooltip: string;
  };
  tabOverlay: {
    previewBanner: string;
  };
  stickyBar: {
    build: string;
    max: string;
    inInventory: string;
    openBuildTooltip: (name: string) => string;
  };
  lobby: {
    liveGoldTitle: string;
    rankedBannerTitle: string;
    rankedBannerBody: string;
    emptyTitle: string;
    emptyBody: string;
    defaultQueue: string;
    swapPrompt: string;
    resetOrder: string;
    resetOrderTooltip: string;
    bansBlue: string;
    bansRed: string;
    allies: string;
    enemies: string;
    hidden: string;
    unranked: string;
    levelShort: string;
    visionShort: string;
    lowLevelTooltip: string;
    accountLevelTooltip: (lvl: number) => string;
    moveUp: string;
    moveDown: string;
    swapTooltip: string;
  };
  draft: {
    title: string;
    countersTitle: (name: string) => string;
    countersEmpty: string;
    synergiesTitle: (name: string) => string;
    synergiesEmpty: string;
    loading: string;
    clickForBuild: string;
    gamesShort: string;
    demoChampSelect: string;
    demoInGame: string;
  };
  build: {
    loading: string;
    emptyPrompt: string;
    closeBuildTooltip: string;
    winRate: string;
    pick: string;
    ban: string;
    games: string;
    refreshTooltip: string;
    runes: string;
    spells: string;
    shop: string;
    importAll: string;
    clientNamePrefix: string;
    runesHeader: (name: string) => string;
    statShards: string;
    spellsHeader: string;
    flashTooltip: string;
    startingItems: string;
    coreBuild: string;
    item4: string;
    item5: string;
    item6: string;
    skillOrderHeader: string;
    levelUpNow: (nextLvl: number) => string;
    nextSkill: (curLvl: number, nextLvl: number) => string;
    alreadyLeveled: string;
    levelUpNowTitle: string;
    nextLevelTitle: string;
    hardMatchups: string;
  };
  meta: {
    searchPlaceholder: string;
    refreshTooltip: string;
    colChamp: string;
    colTier: string;
    colWinRate: string;
    colPick: string;
    colBan: string;
    loadingRole: (role: string) => string;
    noResults: string;
  };
  afterGame: {
    emptyTitle: string;
    emptyBody: string;
    victoryShort: string;
    defeatShort: string;
    victory: string;
    defeat: string;
    statKda: string;
    statCs: string;
    statGold: string;
    statDamage: string;
    statVision: string;
    blueTeam: string;
    redTeam: string;
    visionShort: string;
    goldShort: string;
  };
  settings: {
    desktopCardTitle: string;
    showDesktopLabel: string;
    showDesktopDesc: string;
    overlayCardTitle: string;
    overlayEnableLabel: string;
    overlayEnableDesc: string;
    hotkeyLabel: string;
    hotkeyDesc: string;
    overlayWidthLabel: string;
    overlayHeightLabel: string;
    hotkeyOptions: { value: string; label: string }[];
    tabCardTitle: string;
    tabPreviewBtn: string;
    tabEnableLabel: string;
    tabEnableDesc: string;
    offsetYLabel: string;
    scaleLabel: string;
    rowGapLabel: string;
    autoImportCardTitle: string;
    autoRunesLabel: string;
    autoRunesDesc: string;
    autoSpellsLabel: string;
    autoSpellsDesc: string;
    autoItemsLabel: string;
    autoItemsDesc: string;
    flashPosLabel: string;
    flashPosDesc: string;
    flashLockedNote: string;
    apiCardTitle: string;
    apiKeyLabel: string;
    testKeyBtn: string;
    testingKeyBtn: string;
    apiKeyHint: string;
    regionLabel: string;
    languageLabel: string;
    refreshCacheBtn: string;
    cacheCleared: string;
  };
  tray: {
    openApp: string;
    toggleOverlay: (hotkey: string) => string;
    previewTab: string;
    demoMode: string;
    quit: string;
  };
}

const PL: Translations = {
  localeCode: 'pl-PL',
  nav: {
    lobby: 'Lobby & Mecz',
    meta: 'Meta & Buildy',
    after: 'Po grze',
    settings: 'Ustawienia',
    tipsTitle: 'Wskazówki',
    tipOverlay: 'pokaż / ukryj nakładkę w grze.',
    tipTab: 'różnica złota z itemków nad tabelą.',
    startingApp: 'Uruchamianie LeagueFriendly...',
  },
  titleBar: {
    waitingLol: 'Oczekiwanie na klienta LoL',
    demoTooltip: 'Przełącz tryb podglądu z przykładowymi danymi (bez uruchamiania LoL-a)',
    flashTooltip: 'Szybkie przełączenie klawisza Błysku (Flash D / F)',
    flashLockedTooltip: 'Pozycja Błysku (D/F) jest zablokowana po fazie wyboru bohaterów (w trakcie meczu)',
    overlayOpenTooltip: (hk) => `Otwórz/ukryj nakładkę w grze (${hk})`,
    overlayDisabledTooltip: 'Nakładka dostępna tylko podczas aktywnej gry LoL (lub w Trybie Demo)',
    minimize: 'Minimalizuj',
    maximize: 'Maksymalizuj',
    hideToTray: 'Ukryj do zasobnika systemowego',
    phases: {
      None: 'Menu główne',
      Lobby: 'W lobby',
      Matchmaking: 'W kolejce',
      ReadyCheck: 'Znaleziono mecz',
      ChampSelect: 'Wybór bohaterów',
      GameStart: 'Ładowanie gry',
      InProgress: 'W trakcie gry',
      WaitingForStats: 'Podsumowanie',
      PreEndOfGame: 'Koniec gry',
      EndOfGame: 'Ekran po grze',
      Reconnect: 'Ponowne łączenie',
    },
  },
  overlay: {
    tabLobby: 'Lobby & Złoto',
    tabBuild: 'Build & Runy',
    tabMeta: 'Meta',
    flashTooltip: 'Przełącz Flash (D / F)',
    sizeLabel: 'Rozmiar',
    sizeTooltip: 'Szybka zmiana rozmiaru nakładki',
    hideTooltip: 'Ukryj nakładkę',
    resizeGripTooltip: 'Przeciągnij, aby zmienić rozmiar nakładki',
  },
  tabOverlay: {
    previewBanner: 'Tryb podglądu nakładki Tab — dostosuj Offset Y, Skala i Odstęp wierszy w Ustawieniach',
  },
  stickyBar: {
    build: 'Build',
    max: 'Max',
    inInventory: 'w ekwipunku',
    openBuildTooltip: (name) => `Pokaż pełny build dla ${name}`,
  },
  lobby: {
    liveGoldTitle: 'Podsumowanie złota z przedmiotów (na żywo)',
    rankedBannerTitle: 'Tryb rankingowy (Solo/Duo):',
    rankedBannerBody:
      'Riot Games ukrywa tożsamość graczy w ekranie wyboru bohaterów. LeagueFriendly w pełni respektuje tę zasadę i nie próbuje jej omijać. Statystyki i style gry są widoczne w trybach Normal i ARAM oraz po starcie gry.',
    emptyTitle: 'Czekam na lobby lub grę League of Legends',
    emptyBody:
      'Uruchom klienta LoL i wejdź do wyboru bohaterów (Normal/ARAM) lub meczu, aby zobaczyć rangi, style gry i różnicę złota.',
    defaultQueue: 'Wybór bohaterów',
    swapPrompt: 'Wybierz drugiego gracza z tej samej drużyny, aby zamienić linie',
    resetOrder: 'Resetuj układ',
    resetOrderTooltip: 'Przywróć domyślny układ linii TOP → JNG → MID → ADC → SUPP',
    bansBlue: 'Bany niebiescy:',
    bansRed: 'Czerwoni:',
    allies: 'Twoja drużyna',
    enemies: 'Przeciwnicy',
    hidden: 'Ukryty',
    unranked: 'Unranked',
    levelShort: 'Poz.',
    visionShort: 'Wiz/m',
    lowLevelTooltip: 'Konto o niskim poziomie (możliwy smurf / nowe konto)',
    accountLevelTooltip: (lvl) => `Poziom konta: ${lvl}`,
    moveUp: 'Przesuń wyżej',
    moveDown: 'Przesuń niżej',
    swapTooltip: 'Kliknij, aby zamienić liniami z innym graczem w tej drużynie',
  },
  draft: {
    title: 'Draft: Kontry & Synergie',
    countersTitle: (name) => `Kontry na ${name}`,
    countersEmpty: 'Czekam na wybór przeciwnika...',
    synergiesTitle: (name) => `Synergie z ${name}`,
    synergiesEmpty: 'Czekam na wybór sojusznika...',
    loading: 'Pobieranie kontr i synergii z u.gg...',
    clickForBuild: 'Kliknij, aby otworzyć build',
    gamesShort: 'gier',
    demoChampSelect: 'Podgląd: Wybór bohaterów',
    demoInGame: 'Podgląd: W trakcie gry',
  },
  build: {
    loading: 'Ładowanie buildu z u.gg i zasobów Data Dragon...',
    emptyPrompt: 'Wybierz postać z listy Meta lub najedź na nią w wyborze bohaterów, aby zobaczyć build i runy.',
    closeBuildTooltip: 'Zamknij podgląd buildu i wróć do pełnej listy Meta',
    winRate: 'Win Rate',
    pick: 'Pick',
    ban: 'Ban',
    games: 'gier',
    refreshTooltip: 'Odśwież build z u.gg',
    runes: 'Runy',
    spells: 'Czary',
    shop: 'Sklep',
    importAll: 'Importuj wszystko',
    clientNamePrefix: 'Nazwa w kliencie:',
    runesHeader: (name) => `Runy — LeagueFriendly: ${name}`,
    statShards: 'Odłamki statystyk',
    spellsHeader: 'Czary',
    flashTooltip: 'Przełącz pozycję Błysku (Flash)',
    startingItems: 'Startowe przedmioty',
    coreBuild: 'Core Build',
    item4: '4. przedmiot',
    item5: '5. przedmiot',
    item6: '6. przedmiot',
    skillOrderHeader: 'Kolejność rozwijania umiejętności',
    levelUpNow: (nextLvl) => `TERAZ DODAJ (Poz. ${nextLvl}):`,
    nextSkill: (curLvl, nextLvl) => `Poz. ${curLvl} • Następny (Poz. ${nextLvl}):`,
    alreadyLeveled: 'Już rozwinięte',
    levelUpNowTitle: 'Dodaj teraz!',
    nextLevelTitle: 'Następny poziom',
    hardMatchups: 'Trudne matchupy',
  },
  meta: {
    searchPlaceholder: 'Szukaj postaci...',
    refreshTooltip: 'Odśwież tier listę z u.gg',
    colChamp: 'Postać',
    colTier: 'Tier',
    colWinRate: 'Win Rate',
    colPick: 'Pick',
    colBan: 'Ban Rate',
    loadingRole: (role) => `Pobieranie aktualnej mety z u.gg dla roli ${role}...`,
    noResults: 'Brak wyników.',
  },
  afterGame: {
    emptyTitle: 'Brak zapisanych podsumowań meczów',
    emptyBody:
      'Po zakończeniu meczu LeagueFriendly automatycznie zapisze tutaj zwięzłe podsumowanie wraz z przedmiotami i statystykami.',
    victoryShort: 'Wygrana',
    defeatShort: 'Porażka',
    victory: 'WYGRANA',
    defeat: 'PORAŻKA',
    statKda: 'KDA',
    statCs: 'Farma (CS)',
    statGold: 'Złoto',
    statDamage: 'Obrażenia',
    statVision: 'Wizja',
    blueTeam: 'Drużyna niebieska',
    redTeam: 'Drużyna czerwona',
    visionShort: 'wiz',
    goldShort: 'gold',
  },
  settings: {
    desktopCardTitle: 'Okno aplikacji na drugi monitor',
    showDesktopLabel: 'Pokazuj okno LeagueFriendly (domyślnie włączone)',
    showDesktopDesc:
      'Po wyłączeniu aplikacja chowa się do zasobnika systemowego (traya), a nakładki w grze działają dalej w tle.',
    overlayCardTitle: 'Nakładka w grze (Facecheck style)',
    overlayEnableLabel: 'Włącz chowaną nakładkę w grze',
    overlayEnableDesc: 'Domyślnie ukryta — nie zasłania ekranu. Otwierasz i zamykasz ją skrótem klawiszowym.',
    hotkeyLabel: 'Skrót otwierający nakładkę',
    hotkeyDesc: 'Działa tylko podczas aktywnej gry LoL (tryb Bez ramek / Borderless)',
    overlayWidthLabel: 'Szerokość nakładki',
    overlayHeightLabel: 'Wysokość nakładki',
    hotkeyOptions: [
      { value: 'CommandOrControl+Z', label: 'Ctrl + Z (domyślny)' },
      { value: 'CommandOrControl+X', label: 'Ctrl + X' },
      { value: 'Alt+Z', label: 'Alt + Z' },
      { value: 'Alt+X', label: 'Alt + X' },
      { value: 'F9', label: 'F9' },
      { value: 'F10', label: 'F10' },
    ],
    tabCardTitle: 'Nakładka różnicy złota nad tabelą wyników (Tab)',
    tabPreviewBtn: 'Podgląd nakładki Tab (5s)',
    tabEnableLabel: 'Pokazuj różnicę złota z przedmiotów po przytrzymaniu Tab',
    tabEnableDesc:
      'Wyliczane wyłącznie z widocznych itemków w ekwipunku przez oficjalne Live Client Data API (port 2999). Wymaga trybu gry Bez ramek (Borderless).',
    offsetYLabel: 'Przesunięcie (Offset Y)',
    scaleLabel: 'Skala nakładki',
    rowGapLabel: 'Odstęp wierszy (HUD)',
    autoImportCardTitle: 'Automatyczny import w wyborze bohaterów',
    autoRunesLabel: 'Auto-import run',
    autoRunesDesc: 'Tworzy i ustawia stronę o nazwie "LeagueFriendly: [nazwa postaci]".',
    autoSpellsLabel: 'Auto-import czarów przywoływacza',
    autoSpellsDesc: 'Automatycznie ustawia rekomendowane czary z u.gg w ekranie wyboru.',
    autoItemsLabel: 'Auto-import zestawu przedmiotów do sklepu',
    autoItemsDesc: 'Dodaje w sklepie zakładkę "LeagueFriendly: [nazwa postaci]" (startowe, core, sytuacyjne).',
    flashPosLabel: 'Pozycja Błysku (Flash)',
    flashPosDesc: 'Gdzie automatycznie umieszczać Flash',
    flashLockedNote: 'Zablokowane podczas trwającego meczu (po fazie wyboru bohaterów).',
    apiCardTitle: 'Riot API, Język i Zgodność z zasadami',
    apiKeyLabel: 'Klucz Riot Developer API (opcjonalny)',
    testKeyBtn: 'Testuj klucz',
    testingKeyBtn: 'Sprawdzam...',
    apiKeyHint:
      'Włącza live scouting 10 graczy po starcie meczu rankingowego (Spectator V5, League V4, Match V5, Mastery V4, Summoner V4). Klucz deweloperski wygasa po 24h.',
    regionLabel: 'Region',
    languageLabel: 'Język aplikacji i Data Dragon:',
    refreshCacheBtn: 'Odśwież cache mety u.gg',
    cacheCleared: 'Cache mety u.gg został wyczyszczony.',
  },
  tray: {
    openApp: 'Otwórz LeagueFriendly',
    toggleOverlay: (hk) => `Nakładka w grze (${hk})`,
    previewTab: 'Podgląd nakładki Tab (5s)',
    demoMode: 'Tryb Demo',
    quit: 'Zakończ',
  },
};

const EN: Translations = {
  localeCode: 'en-US',
  nav: {
    lobby: 'Lobby & Match',
    meta: 'Meta & Builds',
    after: 'After Game',
    settings: 'Settings',
    tipsTitle: 'Quick Tips',
    tipOverlay: 'toggle in-game overlay.',
    tipTab: 'item gold diff over scoreboard.',
    startingApp: 'Starting LeagueFriendly...',
  },
  titleBar: {
    waitingLol: 'Waiting for LoL Client',
    demoTooltip: 'Toggle preview mode with sample data (no LoL required)',
    flashTooltip: 'Quickly switch Flash key (D / F)',
    flashLockedTooltip: 'Flash key (D/F) is locked after Champion Select (during a match)',
    overlayOpenTooltip: (hk) => `Show/hide in-game overlay (${hk})`,
    overlayDisabledTooltip: 'Overlay is available only during an active LoL match (or Demo Mode)',
    minimize: 'Minimize',
    maximize: 'Maximize',
    hideToTray: 'Hide to system tray',
    phases: {
      None: 'Main Menu',
      Lobby: 'In Lobby',
      Matchmaking: 'In Queue',
      ReadyCheck: 'Match Found',
      ChampSelect: 'Champion Select',
      GameStart: 'Game Loading',
      InProgress: 'In Game',
      WaitingForStats: 'Post-Game Stats',
      PreEndOfGame: 'End of Game',
      EndOfGame: 'After Game',
      Reconnect: 'Reconnecting',
    },
  },
  overlay: {
    tabLobby: 'Lobby & Gold',
    tabBuild: 'Build & Runes',
    tabMeta: 'Meta',
    flashTooltip: 'Switch Flash (D / F)',
    sizeLabel: 'Size',
    sizeTooltip: 'Quick overlay size preset',
    hideTooltip: 'Hide overlay',
    resizeGripTooltip: 'Drag to resize overlay',
  },
  tabOverlay: {
    previewBanner: 'Tab overlay preview — adjust Offset Y, Scale, and Row Gap in Settings',
  },
  stickyBar: {
    build: 'Build',
    max: 'Max',
    inInventory: 'in inventory',
    openBuildTooltip: (name) => `Show full build for ${name}`,
  },
  lobby: {
    liveGoldTitle: 'Live Item Gold Summary',
    rankedBannerTitle: 'Ranked Solo/Duo:',
    rankedBannerBody:
      'Riot Games hides player identities during Ranked Champion Select. LeagueFriendly strictly respects this policy and never bypasses it. Ranks and playstyle tags appear in Normal/ARAM lobbies and once a Ranked match starts.',
    emptyTitle: 'Waiting for a League of Legends lobby or match',
    emptyBody:
      'Launch the LoL client and enter Champion Select (Normal/ARAM) or a match to see ranks, playstyle tags, and item gold.',
    defaultQueue: 'Champion Select',
    swapPrompt: 'Click another player on the same team to swap lanes',
    resetOrder: 'Reset Order',
    resetOrderTooltip: 'Restore default lane order TOP → JNG → MID → ADC → SUPP',
    bansBlue: 'Blue bans:',
    bansRed: 'Red:',
    allies: 'Your Team',
    enemies: 'Enemies',
    hidden: 'Hidden',
    unranked: 'Unranked',
    levelShort: 'Lvl',
    visionShort: 'Vis/m',
    lowLevelTooltip: 'Low-level account (possible smurf / fresh account)',
    accountLevelTooltip: (lvl) => `Account level: ${lvl}`,
    moveUp: 'Move up',
    moveDown: 'Move down',
    swapTooltip: 'Click to swap lanes with another player on the same team',
  },
  draft: {
    title: 'Draft: Counters & Synergies',
    countersTitle: (name) => `Counters vs ${name}`,
    countersEmpty: 'Waiting for an enemy pick...',
    synergiesTitle: (name) => `Synergies with ${name}`,
    synergiesEmpty: 'Waiting for an ally pick...',
    loading: 'Loading live counters & synergies from u.gg...',
    clickForBuild: 'Click to open build',
    gamesShort: 'games',
    demoChampSelect: 'Preview: Champ Select',
    demoInGame: 'Preview: In Game',
  },
  build: {
    loading: 'Loading build from u.gg and Data Dragon...',
    emptyPrompt: 'Select a champion from the Meta list or hover one in Champion Select to view its build & runes.',
    closeBuildTooltip: 'Close build preview and focus on the Meta list',
    winRate: 'Win Rate',
    pick: 'Pick',
    ban: 'Ban',
    games: 'games',
    refreshTooltip: 'Refresh build from u.gg',
    runes: 'Runes',
    spells: 'Spells',
    shop: 'Item Set',
    importAll: 'Import All',
    clientNamePrefix: 'Client name:',
    runesHeader: (name) => `Runes — LeagueFriendly: ${name}`,
    statShards: 'Stat Shards',
    spellsHeader: 'Spells',
    flashTooltip: 'Switch Flash key',
    startingItems: 'Starting Items',
    coreBuild: 'Core Build',
    item4: '4th Item',
    item5: '5th Item',
    item6: '6th Item',
    skillOrderHeader: 'Skill Leveling Order',
    levelUpNow: (nextLvl) => `LEVEL UP NOW (Lvl ${nextLvl}):`,
    nextSkill: (curLvl, nextLvl) => `Lvl ${curLvl} • Next (Lvl ${nextLvl}):`,
    alreadyLeveled: 'Already leveled',
    levelUpNowTitle: 'Level up now!',
    nextLevelTitle: 'Next level',
    hardMatchups: 'Tough Matchups',
  },
  meta: {
    searchPlaceholder: 'Search champion...',
    refreshTooltip: 'Refresh tier list from u.gg',
    colChamp: 'Champion',
    colTier: 'Tier',
    colWinRate: 'Win Rate',
    colPick: 'Pick',
    colBan: 'Ban Rate',
    loadingRole: (role) => `Fetching live u.gg meta for ${role}...`,
    noResults: 'No results found.',
  },
  afterGame: {
    emptyTitle: 'No saved match summaries yet',
    emptyBody:
      'After a match finishes, LeagueFriendly automatically saves a concise summary here with items and stats.',
    victoryShort: 'Victory',
    defeatShort: 'Defeat',
    victory: 'VICTORY',
    defeat: 'DEFEAT',
    statKda: 'KDA',
    statCs: 'CS',
    statGold: 'Gold',
    statDamage: 'Damage',
    statVision: 'Vision',
    blueTeam: 'Blue Team',
    redTeam: 'Red Team',
    visionShort: 'vis',
    goldShort: 'gold',
  },
  settings: {
    desktopCardTitle: 'Second Monitor Desktop Window',
    showDesktopLabel: 'Show LeagueFriendly window (on by default)',
    showDesktopDesc:
      'When disabled, the app hides to the system tray while in-game overlays keep running in the background.',
    overlayCardTitle: 'In-Game Overlay (Facecheck style)',
    overlayEnableLabel: 'Enable toggleable in-game overlay',
    overlayEnableDesc: 'Hidden by default so nothing blocks your screen. Toggle anytime in-game with a hotkey.',
    hotkeyLabel: 'Overlay toggle hotkey',
    hotkeyDesc: 'Active strictly during an ongoing LoL match (Borderless mode)',
    overlayWidthLabel: 'Overlay width',
    overlayHeightLabel: 'Overlay height',
    hotkeyOptions: [
      { value: 'CommandOrControl+Z', label: 'Ctrl + Z (default)' },
      { value: 'CommandOrControl+X', label: 'Ctrl + X' },
      { value: 'Alt+Z', label: 'Alt + Z' },
      { value: 'Alt+X', label: 'Alt + X' },
      { value: 'F9', label: 'F9' },
      { value: 'F10', label: 'F10' },
    ],
    tabCardTitle: 'Scoreboard Item Gold Overlay (Tab)',
    tabPreviewBtn: 'Preview Tab overlay (5s)',
    tabEnableLabel: 'Show item gold difference while holding Tab',
    tabEnableDesc:
      'Calculated strictly from visible inventory items via the official Live Client Data API (port 2999). Requires Borderless mode.',
    offsetYLabel: 'Vertical offset (Offset Y)',
    scaleLabel: 'Overlay scale',
    rowGapLabel: 'Row spacing (HUD)',
    autoImportCardTitle: 'Champion Select Auto-Import',
    autoRunesLabel: 'Auto-import runes',
    autoRunesDesc: 'Creates and selects a rune page named "LeagueFriendly: [Champion]".',
    autoSpellsLabel: 'Auto-import summoner spells',
    autoSpellsDesc: 'Automatically applies recommended spells from u.gg during Champion Select.',
    autoItemsLabel: 'Auto-import shop item set',
    autoItemsDesc: 'Adds a "LeagueFriendly: [Champion]" tab in the shop (starting, core, situational).',
    flashPosLabel: 'Flash key slot',
    flashPosDesc: 'Where Flash should be placed automatically',
    flashLockedNote: 'Locked during an active match (after Champion Select).',
    apiCardTitle: 'Riot API, Language & Compliance',
    apiKeyLabel: 'Riot Developer API Key (optional)',
    testKeyBtn: 'Test Key',
    testingKeyBtn: 'Checking...',
    apiKeyHint:
      'Enables live 10-player scouting after Ranked matches start (Spectator V5, League V4, Match V5, Mastery V4, Summoner V4). Dev keys expire after 24h.',
    regionLabel: 'Region',
    languageLabel: 'App & Data Dragon language:',
    refreshCacheBtn: 'Refresh u.gg meta cache',
    cacheCleared: 'u.gg meta cache has been cleared.',
  },
  tray: {
    openApp: 'Open LeagueFriendly',
    toggleOverlay: (hk) => `In-game overlay (${hk})`,
    previewTab: 'Preview Tab overlay (5s)',
    demoMode: 'Demo Mode',
    quit: 'Quit',
  },
};

export function getTranslations(lang?: AppLang): Translations {
  return lang === 'en_US' ? EN : PL;
}

export function localizePlaystyleTag(tag: PlaystyleTag, lang?: AppLang): PlaystyleTag {
  if (lang !== 'en_US') return tag;

  const numMatch = tag.label.match(/\((\d+)x\)/);
  const kMatch = tag.label.match(/\((\d+)k/i);

  switch (tag.id) {
    case 'otp':
      return { ...tag, label: 'OTP / Main', detail: 'Frequently plays this champion in recent matches' };
    case 'win-streak':
    case 'streak':
      return {
        ...tag,
        label: `Win Streak${numMatch ? ` (${numMatch[1]}x)` : ''}`,
        detail: numMatch ? `Won ${numMatch[1]} games in a row` : 'Currently on a winning streak',
      };
    case 'loss-streak':
    case 'loss':
      return {
        ...tag,
        label: `Loss Streak${numMatch ? ` (${numMatch[1]}x)` : ''}`,
        detail: numMatch ? `Lost ${numMatch[1]} games in a row` : 'Currently on a losing streak',
      };
    case 'farm-machine':
    case 'farm':
      return { ...tag, label: 'CS Machine', detail: tag.detail.replace('Średnio', 'Avg').replace('w ostatnich', 'over last').replace('grach', 'games') };
    case 'vision-master':
    case 'vision':
      return { ...tag, label: 'Vision Master', detail: tag.detail.replace('Średnio', 'Avg').replace('wizji/min', 'vision/min') };
    case 'low-vision':
    case 'low-vis':
      return { ...tag, label: 'Low Vision', detail: tag.detail.replace('Średnio tylko', 'Avg only').replace('wizji/min', 'vision/min') };
    case 'high-deaths':
    case 'deaths':
      return { ...tag, label: 'High Deaths', detail: tag.detail.replace('Średnio', 'Avg').replace('śmierci na mecz', 'deaths per game') };
    case 'safe-player':
    case 'safe':
      return { ...tag, label: 'Safe Player', detail: tag.detail.replace('Średnio tylko', 'Avg only').replace('śmierci na mecz', 'deaths per game') };
    case 'aggressive':
    case 'aggro':
      return { ...tag, label: 'Aggressive', detail: tag.detail.replace('Średnio', 'Avg').replace('zabójstw na mecz', 'kills per game') };
    case 'first-blood':
    case 'fb':
      return { ...tag, label: 'First Blood', detail: 'High first blood involvement in recent games' };
    case 'mastery-main':
      return {
        ...tag,
        label: `Main${kMatch ? ` (${kMatch[1]}k pts)` : ''}`,
        detail: tag.detail.replace('punktów maestrii na tej postaci', 'mastery points on this champion'),
      };
    default:
      return tag;
  }
}
