const assert = require('assert');
const { DataDragonService, normalizePerkIdsForLcu } = require('../dist-electron/electron/services/dataDragon');
const { UGGMetaProvider } = require('../dist-electron/electron/services/metaProvider');
const { analyzePlaystyle } = require('../dist-electron/electron/services/playstyleAnalyzer');
const { calculateLiveGoldFromPayload, AdcQuestBootMemory } = require('../dist-electron/electron/services/liveClientApi');
const { extractEogPlayerItems } = require('../dist-electron/electron/services/lcuClient');

async function main() {
  console.log('1) Testing DataDragonService...');
  const ddragon = new DataDragonService();
  const staticData = await ddragon.load('pl_PL', true);
  assert(staticData.version, 'version missing');
  assert(Object.keys(staticData.champions).length > 150, 'expected >150 champions');
  assert(Object.keys(staticData.items).length > 100, 'expected >100 items');
  assert(Object.keys(staticData.spells).length > 5, 'expected >5 spells');
  assert(staticData.runeTrees.length === 5, 'expected 5 rune trees');
  console.log(
    `   OK: patch=${staticData.version}, champs=${Object.keys(staticData.champions).length}, items=${Object.keys(staticData.items).length}, runes=${staticData.runeTrees.length}`
  );

  console.log('2) Testing UGGMetaProvider live Ahri Mid + ARAM...');
  const meta = new UGGMetaProvider();
  const ahriMid = await meta.getBuild(103, 'mid', staticData.version, staticData.runeTrees, true);
  assert(ahriMid.selectedPerkIds.length === 9, `expected 9 perkIds, got ${ahriMid.selectedPerkIds.length}`);
  assert(ahriMid.spells.length === 2, 'expected 2 spells');
  assert(ahriMid.coreItems.length >= 2, 'expected >=2 core items');
  console.log(
    `   OK Mid: source=${ahriMid.source}, tier=${ahriMid.tier}, WR=${ahriMid.winRate}%, pick=${ahriMid.pickRate}%, ban=${ahriMid.banRate}%, perks=[${ahriMid.selectedPerkIds.join(',')}], core=[${ahriMid.coreItems.join(',')}]`
  );

  const ahriAram = await meta.getBuild(103, 'aram', staticData.version, staticData.runeTrees, true);
  assert(ahriAram.selectedPerkIds.length === 9, 'ARAM expected 9 perkIds');
  console.log(
    `   OK ARAM: source=${ahriAram.source}, WR=${ahriAram.winRate}%, perks=[${ahriAram.selectedPerkIds.join(',')}]`
  );

  const jinxAdc = await meta.getBuild(222, 'adc', staticData.version, staticData.runeTrees, true);
  assert(Array.isArray(jinxAdc.seventhItemOptions) && jinxAdc.seventhItemOptions.length > 0, 'Expected ADC 7th item options from u.gg');
  console.log(
    `   OK Jinx ADC 7th item: source=${jinxAdc.source}, core=[${jinxAdc.coreItems.join(',')}], 7th=[${jinxAdc.seventhItemOptions.map((o) => o.id).join(',')}]`
  );

  console.log('3) Testing normalizePerkIdsForLcu ordering...');
  const norm = normalizePerkIdsForLcu(
    staticData.runeTrees,
    8100,
    8200,
    [8106, 8139, 8226, 8112, 8237, 8140], // intentionally shuffled
    ['5005', '5008', '5011']
  );
  assert.strictEqual(norm.selectedPerkIds[0], 8112, 'keystone must be first');
  assert.strictEqual(norm.selectedPerkIds.length, 9, 'must return 9 elements');
  console.log(`   OK: normalized=[${norm.selectedPerkIds.join(',')}]`);

  console.log('4) Testing playstyleAnalyzer...');
  const analysis = analyzePlaystyle(
    [
      { championId: 103, win: true, kills: 10, deaths: 2, assists: 8, cs: 250, visionScore: 45, durationSec: 1800, firstBloodKill: true },
      { championId: 103, win: true, kills: 9, deaths: 3, assists: 7, cs: 245, visionScore: 42, durationSec: 1800, firstBloodKill: false },
      { championId: 103, win: true, kills: 11, deaths: 2, assists: 9, cs: 260, visionScore: 48, durationSec: 1800, firstBloodKill: true },
      { championId: 103, win: false, kills: 6, deaths: 4, assists: 5, cs: 230, visionScore: 40, durationSec: 1800, firstBloodKill: false },
    ],
    103
  );
  const labels = analysis.tags.map((t) => t.label);
  assert(labels.includes('Maszyna do farmy'), 'missing Maszyna do farmy');
  assert(labels.includes('Mistrz wizji'), 'missing Mistrz wizji');
  assert(labels.includes('OTP / Main'), 'missing OTP / Main');
  assert(labels.includes('Seria wygranych (3x)'), 'missing Seria wygranych (3x)');
  console.log(`   OK: tags=[${labels.join(', ')}]`);

  console.log('5) Testing calculateLiveGoldFromPayload...');
  const samplePayload = {
    gameData: { gameTime: 900, gameMode: 'CLASSIC' },
    activePlayer: { riotId: 'Player#EUW' },
    allPlayers: [
      {
        riotId: 'Player#EUW',
        summonerName: 'Player',
        championName: 'Ahri',
        team: 'ORDER',
        position: 'MIDDLE',
        level: 10,
        isDead: false,
        scores: { kills: 3, deaths: 0, assists: 2, creepScore: 120 },
        items: [{ itemID: 3118, count: 1 }, { itemID: 1056, count: 1 }],
      },
      {
        riotId: 'Enemy#EUW',
        summonerName: 'Enemy',
        championName: 'Zed',
        team: 'CHAOS',
        position: 'MIDDLE',
        level: 9,
        isDead: false,
        scores: { kills: 0, deaths: 3, assists: 1, creepScore: 95 },
        items: [{ itemID: 3134, count: 1 }, { itemID: 1036, count: 2 }],
      },
    ],
  };
  const gold = calculateLiveGoldFromPayload(samplePayload, ddragon);
  const expectedBlue = ddragon.getItemGoldTotal(3118) + ddragon.getItemGoldTotal(1056);
  const expectedRed = ddragon.getItemGoldTotal(3134) + ddragon.getItemGoldTotal(1036) * 2;
  assert.strictEqual(gold.blueTotalGold, expectedBlue, 'blue item gold mismatch');
  assert.strictEqual(gold.redTotalGold, expectedRed, 'red item gold mismatch');
  assert.strictEqual(gold.totalDiff, expectedBlue - expectedRed, 'diff mismatch');
  console.log(`   OK: blue=${gold.blueTotalGold}g, red=${gold.redTotalGold}g, diff=${gold.totalDiff}g`);

  console.log('6) Testing ADC Role Quest 7th-slot boots persistence...');
  const bootMem = new AdcQuestBootMemory();
  const makeAdcPayload = (gameTime, itemIds) => ({
    gameData: { gameTime, gameMode: 'CLASSIC' },
    activePlayer: { riotId: 'AdcMain#EUNE' },
    allPlayers: [
      {
        riotId: 'AdcMain#EUNE',
        summonerName: 'AdcMain',
        championName: 'Jinx',
        team: 'ORDER',
        position: 'BOTTOM',
        level: 11,
        isDead: false,
        scores: { kills: 4, deaths: 1, assists: 2, creepScore: 150 },
        items: itemIds.map((itemID) => ({ itemID, count: 1 })),
      },
    ],
  });
  calculateLiveGoldFromPayload(makeAdcPayload(300, [3031, 3006]), ddragon, bootMem);
  calculateLiveGoldFromPayload(makeAdcPayload(330, [3031, 3006]), ddragon, bootMem);
  const afterQuest = calculateLiveGoldFromPayload(makeAdcPayload(900, [3031, 6676]), ddragon, bootMem);
  const adcAfter = afterQuest.lanes.find((l) => l.blue && l.blue.position === 'BOTTOM').blue;
  assert(adcAfter.items.some((it) => it.id === 3006), 'ADC quest boots 3006 should be restored');
  const expectedAfterGold =
    ddragon.getItemGoldTotal(3031) + ddragon.getItemGoldTotal(6676) + ddragon.getItemGoldTotal(3006);
  assert.strictEqual(adcAfter.itemGold, expectedAfterGold, 'ADC itemGold must include restored boots');
  const futureApi = calculateLiveGoldFromPayload(makeAdcPayload(905, [3031, 6676, 3006]), ddragon, bootMem);
  const adcFuture = futureApi.lanes.find((l) => l.blue && l.blue.position === 'BOTTOM').blue;
  assert.strictEqual(
    adcFuture.items.filter((it) => it.id === 3006).length,
    1,
    'boots must not be double-counted when API returns them'
  );
  const undoMem = new AdcQuestBootMemory();
  calculateLiveGoldFromPayload(makeAdcPayload(240, [1001]), ddragon, undoMem);
  const afterUndo = calculateLiveGoldFromPayload(makeAdcPayload(245, []), ddragon, undoMem);
  const adcUndo = afterUndo.lanes.find((l) => l.blue && l.blue.position === 'BOTTOM').blue;
  assert(!adcUndo.items.some((it) => it.id === 1001), 'undone unconfirmed boots must not be restored');

  // Test hidden Tier-2 boot detection via activePlayer.championStats.moveSpeed (e.g. Ezreal with Ionian Boots 3158)
  const msMem = new AdcQuestBootMemory();
  msMem.setRecommendedBootId(3158);
  const makeEzrealPayload = (gameTime, liveMoveSpeed, itemIds) => ({
    gameData: { gameTime, gameMode: 'CLASSIC' },
    activePlayer: {
      riotId: 'EzMain#LEC',
      championStats: { moveSpeed: liveMoveSpeed },
    },
    allPlayers: [
      {
        riotId: 'EzMain#LEC',
        summonerName: 'EzMain',
        championName: 'Ezreal',
        team: 'ORDER',
        position: 'BOTTOM',
        level: 12,
        isDead: false,
        scores: { kills: 3, deaths: 1, assists: 2, creepScore: 160 },
        items: itemIds.map((itemID) => ({ itemID, count: 1 })),
      },
    ],
  });
  const msFirst = calculateLiveGoldFromPayload(makeEzrealPayload(900, 370, [3078, 3042]), ddragon, msMem);
  assert(!msFirst.activePlayerHasHiddenQuestTier2Boots, 'hidden Tier-2 boots should not confirm before 10s');
  const msConfirmed = calculateLiveGoldFromPayload(makeEzrealPayload(912, 370, [3078, 3042]), ddragon, msMem);
  const ezPlayer = msConfirmed.lanes.find((l) => l.blue && l.blue.position === 'BOTTOM').blue;
  assert(msConfirmed.activePlayerHasHiddenQuestTier2Boots, 'hidden Tier-2 boots should confirm after >=10s at +45 MS');
  assert(ezPlayer.items.some((it) => it.id === 3158), 'recommended Ionian Boots 3158 should be restored');
  assert.strictEqual(
    ezPlayer.itemGold,
    ddragon.getItemGoldTotal(3078) + ddragon.getItemGoldTotal(3042) + ddragon.getItemGoldTotal(3158),
    'Ezreal itemGold should include restored Ionian Boots 3158'
  );
  const noBootMem = new AdcQuestBootMemory();
  noBootMem.setRecommendedBootId(3158);
  calculateLiveGoldFromPayload(makeEzrealPayload(900, 325, [3078]), ddragon, noBootMem);
  const noBootCheck = calculateLiveGoldFromPayload(makeEzrealPayload(920, 325, [3078]), ddragon, noBootMem);
  assert(!noBootCheck.activePlayerHasHiddenQuestTier2Boots, 'base MS without boots must not trigger false positive');

  console.log('   OK: ADC quest boots restored cleanly (memory + moveSpeed), no double-count, shop undo & no-boots respected');

  console.log('7) Testing extractEogPlayerItems (After-Game items)...');
  const modernItems = extractEogPlayerItems({
    items: [3031, 6676, 3036, 3094, 1043, 1036, 3363],
    roleBoundItem: 3006,
    stats: {},
  });
  assert.deepStrictEqual(modernItems, [3031, 6676, 3036, 3094, 1043, 1036, 3363, 3006]);
  const legacyItems = extractEogPlayerItems({
    stats: { ITEM0: 3118, ITEM1: 3020, ITEM2: 4645, ITEM3: 0, ITEM4: 0, ITEM5: 0, ITEM6: 3340 },
  });
  assert.deepStrictEqual(legacyItems, [3118, 3020, 4645, 0, 0, 0, 3340]);
  console.log('   OK: modern items[], roleBoundItem (7th slot), and legacy stats fallback verified');

  console.log('8) Testing live u.gg Draft Helper (counters + synergies)...');
  const adcDraft = await meta.getDraftRecommendations(
    {
      myRole: 'adc',
      enemyChampIds: [51], // Caitlyn
      allyChampIds: [412], // Thresh
      excludedChampIds: [51, 412, 15], // ban Sivir (15)
    },
    staticData.version
  );
  assert(adcDraft.counters.length >= 3, `expected >=3 ADC counters, got ${adcDraft.counters.length}`);
  assert(adcDraft.synergies.length >= 3, `expected >=3 ADC synergies, got ${adcDraft.synergies.length}`);
  assert(!adcDraft.counters.some((c) => c.championId === 15), 'banned Sivir must not appear in counters');
  assert(!adcDraft.synergies.some((s) => s.championId === 15), 'banned Sivir must not appear in synergies');
  assert(adcDraft.counters.every((c) => c.winRate > 45), 'ADC counter WRs should be >45%');
  assert(adcDraft.synergies.every((s) => s.winRate > 45), 'ADC synergy WRs should be >45%');
  console.log(
    `   OK ADC draft: counters=[${adcDraft.counters.map((c) => `${staticData.champions[c.championId]?.name}:${c.winRate}%`).join(', ')}], synergies=[${adcDraft.synergies.map((s) => `${staticData.champions[s.championId]?.name}:${s.winRate}%`).join(', ')}]`
  );

  const midDraft = await meta.getDraftRecommendations(
    {
      myRole: 'mid',
      enemyChampIds: [238], // Zed
      allyChampIds: [64], // Lee Sin
      excludedChampIds: [238, 64],
    },
    staticData.version
  );
  assert(midDraft.counters.length >= 3, `expected >=3 Mid counters, got ${midDraft.counters.length}`);
  assert(midDraft.counters[0].winRate > 50, `expected top Mid counter WR >50%, got ${midDraft.counters[0].winRate}`);
  assert(midDraft.synergies.length >= 3, `expected >=3 Mid synergies, got ${midDraft.synergies.length}`);
  console.log(
    `   OK Mid draft: counters=[${midDraft.counters.map((c) => `${staticData.champions[c.championId]?.name}:${c.winRate}%`).join(', ')}], synergies=[${midDraft.synergies.map((s) => `${staticData.champions[s.championId]?.name}:${s.winRate}%`).join(', ')}]`
  );

  console.log('\nALL CORE CHECKS PASSED.');
}

main().catch((err) => {
  console.error('VERIFY FAILED:', err);
  process.exit(1);
});
