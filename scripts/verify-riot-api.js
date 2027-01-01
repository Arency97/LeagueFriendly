const assert = require('assert');
const { RiotApiService } = require('../dist-electron/electron/services/riotApi');

async function main() {
  const key = process.env.RIOT_API_KEY;
  if (!key) {
    throw new Error('Set RIOT_API_KEY env var before running verify-riot-api.js');
  }

  const region = process.env.RIOT_REGION || 'EUN1';
  const api = new RiotApiService();
  api.configure(key, region);

  console.log('1) Testing Riot API key via status-v4...');
  const test = await api.testKey();
  console.log(`   ${test.ok ? 'OK' : 'FAIL'}: ${test.message}`);
  assert(test.ok, test.message);

  console.log('2) Fetching 1 live Challenger entry from EUN1 (league-v4)...');
  const chalRes = await api.requestJson(
    `https://${region.toLowerCase()}.api.riotgames.com/lol/league/v4/challengerleagues/by-queue/RANKED_SOLO_5x5`
  );
  assert.strictEqual(chalRes.status, 200, `Expected 200, got ${chalRes.status}`);
  const sample = chalRes.data?.entries?.[0];
  assert(sample?.puuid, 'No PUUID in challenger entry');
  const puuid = sample.puuid;
  console.log(`   OK: sample PUUID prefix=${puuid.slice(0, 12)}..., LP=${sample.leaguePoints}`);

  console.log('3) Testing ACCOUNT-V1 (by-puuid)...');
  const account = await api.getAccountByPuuid(puuid);
  assert(account?.gameName, 'account-v1 returned no gameName');
  console.log(`   OK: ${account.gameName}#${account.tagLine}`);

  console.log('4) Testing MATCH-V5 (4 recent matches)...');
  const matches = await api.getRecentMatches(puuid, 4);
  assert(matches.length > 0, 'match-v5 returned 0 matches');
  const sampleChampId = matches[0].championId;
  console.log(`   OK: fetched ${matches.length} matches, latest championId=${sampleChampId}`);

  console.log('5) Testing CHAMPION-MASTERY-V4...');
  const mastery = await api.getChampionMastery(puuid, sampleChampId);
  console.log(`   OK: masteryPoints=${mastery.toLocaleString('pl-PL')}`);

  console.log('6) Testing combined scoutPlayer(...)...');
  const scouted = await api.scoutPlayer(puuid, sampleChampId, 4);
  assert(scouted.tier && scouted.tier !== 'UNRANKED', 'Expected ranked tier');
  console.log(
    `   OK: ${scouted.tier} ${scouted.division} (${scouted.lp} LP), WR=${scouted.winRate}%, avgCS/m=${(scouted.avgCsPerMin || 0).toFixed(1)}, avgWiz/m=${(scouted.avgVisionPerMin || 0).toFixed(2)}, tags=[${(scouted.playstyleTags || []).map((t) => t.label).join(', ')}]`
  );

  console.log('7) Testing SPECTATOR-V5 (active game check, 404 is valid if player not ingame)...');
  const spec = await api.getActiveSpectatorGame(puuid);
  console.log(`   OK: activeGame=${spec ? `YES (${spec.participants.length} players)` : 'NO (not currently in match)'}`);

  console.log('\nALL RIOT API CHECKS PASSED.');
}

main().catch((err) => {
  console.error('RIOT API VERIFY FAILED:', err);
  process.exit(1);
});
