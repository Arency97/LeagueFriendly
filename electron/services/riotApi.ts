import { LobbyPlayer } from '../../src/shared/types';
import { analyzePlaystyle, SimpleMatchRecord } from './playstyleAnalyzer';

const PLATFORM_TO_REGIONAL: Record<string, string> = {
  EUN1: 'europe',
  EUW1: 'europe',
  TR1: 'europe',
  RU: 'europe',
  NA1: 'americas',
  BR1: 'americas',
  LA1: 'americas',
  LA2: 'americas',
  KR: 'asia',
  JP1: 'asia',
  OC1: 'sea',
  PH2: 'sea',
  SG2: 'sea',
  TH2: 'sea',
  TW2: 'sea',
  VN2: 'sea',
};

export interface RiotAccount {
  puuid: string;
  gameName: string;
  tagLine: string;
}

export interface RiotRankedEntry {
  queueType: string;
  tier: string;
  rank: string;
  leaguePoints: number;
  wins: number;
  losses: number;
}

export interface RiotSpectatorParticipant {
  puuid: string;
  teamId: number;
  spell1Id: number;
  spell2Id: number;
  championId: number;
  riotId?: string;
  summonerName?: string;
}

export interface RiotSpectatorGame {
  gameId: number;
  gameQueueConfigId: number;
  gameMode: string;
  participants: RiotSpectatorParticipant[];
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class RiotApiService {
  private apiKey = '';
  private platform = 'eun1';
  private regional = 'europe';
  private keyRejected = false;

  // Sliding-window timestamps (conservative under Dev Key limits: 20/1s, 100/2min)
  private requestTimestamps: number[] = [];
  private matchCache: Map<string, any> = new Map();
  private scoutCache: Map<string, { at: number; data: Partial<LobbyPlayer> }> = new Map();
  private readonly SCOUT_TTL_MS = 10 * 60 * 1000;

  configure(apiKey: string, region: string): void {
    const trimmed = String(apiKey || '').trim();
    const upper = String(region || 'EUN1').toUpperCase();
    if (trimmed !== this.apiKey) {
      this.keyRejected = false;
      this.scoutCache.clear();
    }
    this.apiKey = trimmed;
    this.platform = upper.toLowerCase();
    this.regional = PLATFORM_TO_REGIONAL[upper] || 'europe';
  }

  setDetectedRegion(platformId: string): void {
    const upper = String(platformId || '').trim().toUpperCase();
    if (!upper || !PLATFORM_TO_REGIONAL[upper]) return;
    if (this.platform !== upper.toLowerCase()) {
      this.platform = upper.toLowerCase();
      this.regional = PLATFORM_TO_REGIONAL[upper];
      this.scoutCache.clear();
    }
  }

  isConfigured(): boolean {
    return this.apiKey.startsWith('RGAPI-') && !this.keyRejected;
  }

  private getPlatformHost(): string {
    return `https://${this.platform}.api.riotgames.com`;
  }

  private getRegionalHost(): string {
    return `https://${this.regional}.api.riotgames.com`;
  }

  private async waitForRateSlot(): Promise<void> {
    while (true) {
      const now = Date.now();
      this.requestTimestamps = this.requestTimestamps.filter((t) => now - t < 120_000);
      const lastSec = this.requestTimestamps.filter((t) => now - t < 1_000).length;
      const lastTwoMin = this.requestTimestamps.length;

      if (lastSec < 15 && lastTwoMin < 85) {
        this.requestTimestamps.push(now);
        return;
      }

      if (lastSec >= 15) {
        await sleep(250);
      } else {
        const oldest = this.requestTimestamps[0] ?? now;
        const waitMs = Math.max(250, Math.min(2000, 120_000 - (now - oldest) + 50));
        await sleep(waitMs);
      }
    }
  }

  async requestJson<T>(url: string, retries = 2): Promise<{ status: number; data: T | null }> {
    if (!this.apiKey) {
      return { status: 0, data: null };
    }
    if (this.keyRejected) {
      return { status: 403, data: null };
    }

    for (let attempt = 0; attempt <= retries; attempt += 1) {
      await this.waitForRateSlot();
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 8000);
      try {
        const res = await fetch(url, {
          signal: controller.signal,
          headers: { 'X-Riot-Token': this.apiKey },
        });
        if (res.status === 429) {
          const retryAfterSec = Number(res.headers.get('retry-after') || '2');
          await sleep(Math.max(1000, Math.min(10_000, retryAfterSec * 1000)));
          continue;
        }
        if (res.status === 401 || res.status === 403) {
          this.keyRejected = true;
          return { status: res.status, data: null };
        }
        if (res.status === 404) {
          return { status: 404, data: null };
        }
        if (!res.ok) {
          return { status: res.status, data: null };
        }
        const data = (await res.json()) as T;
        return { status: res.status, data };
      } catch {
        if (attempt === retries) {
          return { status: 0, data: null };
        }
        await sleep(300);
      } finally {
        clearTimeout(timer);
      }
    }
    return { status: 0, data: null };
  }

  async testKey(): Promise<{ ok: boolean; message: string }> {
    if (!this.apiKey) {
      return { ok: false, message: 'Brak klucza Riot API. Wklej klucz zaczynający się od RGAPI-.' };
    }
    this.keyRejected = false;
    const url = `${this.getPlatformHost()}/lol/status/v4/platform-data`;
    const res = await this.requestJson<any>(url, 1);
    if (res.status === 200) {
      const regionName = res.data?.name || this.platform.toUpperCase();
      return {
        ok: true,
        message: `Klucz Riot API aktywny! Połączono z serwerem ${regionName} (${this.platform.toUpperCase()} / ${this.regional}).`,
      };
    }
    if (res.status === 401 || res.status === 403) {
      return {
        ok: false,
        message: `Klucz odrzucony lub wygasł (HTTP ${res.status}). Wygeneruj nowy klucz w portalu Riot Developer.`,
      };
    }
    return {
      ok: false,
      message: `Nie udało się zweryfikować klucza (HTTP ${res.status || 'błąd sieci'}).`,
    };
  }

  async getAccountByPuuid(puuid: string): Promise<RiotAccount | null> {
    if (!puuid) return null;
    const res = await this.requestJson<RiotAccount>(
      `${this.getRegionalHost()}/riot/account/v1/accounts/by-puuid/${encodeURIComponent(puuid)}`
    );
    return res.data;
  }

  async getAccountByRiotId(gameName: string, tagLine: string): Promise<RiotAccount | null> {
    if (!gameName || !tagLine) return null;
    const res = await this.requestJson<RiotAccount>(
      `${this.getRegionalHost()}/riot/account/v1/accounts/by-riot-id/${encodeURIComponent(gameName)}/${encodeURIComponent(tagLine)}`
    );
    return res.data;
  }

  async getRankedByPuuid(puuid: string): Promise<RiotRankedEntry[]> {
    if (!puuid) return [];
    const res = await this.requestJson<RiotRankedEntry[]>(
      `${this.getPlatformHost()}/lol/league/v4/entries/by-puuid/${encodeURIComponent(puuid)}`
    );
    return Array.isArray(res.data) ? res.data : [];
  }

  async getChampionMastery(puuid: string, championId: number): Promise<number> {
    if (!puuid || !championId) return 0;
    const res = await this.requestJson<{ championPoints?: number }>(
      `${this.getPlatformHost()}/lol/champion-mastery/v4/champion-masteries/by-puuid/${encodeURIComponent(puuid)}/by-champion/${championId}`
    );
    return Number(res.data?.championPoints ?? 0);
  }

  async getRecentMatches(puuid: string, count = 6): Promise<SimpleMatchRecord[]> {
    if (!puuid) return [];
    const idsRes = await this.requestJson<string[]>(
      `${this.getRegionalHost()}/lol/match/v5/matches/by-puuid/${encodeURIComponent(puuid)}/ids?start=0&count=${count}`
    );
    const ids = Array.isArray(idsRes.data) ? idsRes.data : [];
    const records: SimpleMatchRecord[] = [];

    for (const matchId of ids) {
      let match = this.matchCache.get(matchId);
      if (!match) {
        const mRes = await this.requestJson<any>(
          `${this.getRegionalHost()}/lol/match/v5/matches/${encodeURIComponent(matchId)}`
        );
        if (mRes.data) {
          match = mRes.data;
          this.matchCache.set(matchId, match);
          if (this.matchCache.size > 250) {
            const firstKey = this.matchCache.keys().next().value;
            if (firstKey) this.matchCache.delete(firstKey);
          }
        }
      }
      if (!match?.info?.participants) continue;
      const part = match.info.participants.find((p: any) => p.puuid === puuid);
      if (!part) continue;
      records.push({
        championId: Number(part.championId ?? 0),
        win: Boolean(part.win),
        kills: Number(part.kills ?? 0),
        deaths: Number(part.deaths ?? 0),
        assists: Number(part.assists ?? 0),
        cs: Number(part.totalMinionsKilled ?? 0) + Number(part.neutralMinionsKilled ?? 0),
        visionScore: Number(part.visionScore ?? 0),
        durationSec: Number(match.info.gameDuration ?? 0),
        firstBloodKill: Boolean(part.firstBloodKill),
        queueId: Number(match.info.queueId ?? 0),
      });
    }

    return records;
  }

  async getSummonerByPuuid(puuid: string): Promise<{ summonerLevel: number } | null> {
    if (!puuid) return null;
    const res = await this.requestJson<{ summonerLevel?: number }>(
      `${this.getPlatformHost()}/lol/summoner/v4/summoners/by-puuid/${encodeURIComponent(puuid)}`
    );
    if (res.status !== 200 || !res.data) return null;
    return { summonerLevel: Number(res.data.summonerLevel ?? 0) };
  }

  async getActiveSpectatorGame(puuid: string): Promise<RiotSpectatorGame | null> {
    if (!puuid) return null;
    const res = await this.requestJson<RiotSpectatorGame>(
      `${this.getPlatformHost()}/lol/spectator/v5/active-games/by-summoner/${encodeURIComponent(puuid)}`
    );
    return res.status === 200 ? res.data : null;
  }

  async scoutPlayer(
    puuid: string,
    pickedChampionId: number,
    maxMatches = 6
  ): Promise<Partial<LobbyPlayer>> {
    const cacheKey = `${puuid}:${pickedChampionId}`;
    const cached = this.scoutCache.get(cacheKey);
    if (cached && Date.now() - cached.at < this.SCOUT_TTL_MS) {
      return cached.data;
    }

    const result: Partial<LobbyPlayer> = {
      tier: 'UNRANKED',
      division: '',
      lp: 0,
      wins: 0,
      losses: 0,
      winRate: 0,
      playstyleTags: [],
    };

    if (!this.isConfigured() || !puuid) {
      return result;
    }

    const [rankedList, masteryPoints, records, summonerInfo] = await Promise.all([
      this.getRankedByPuuid(puuid),
      pickedChampionId > 0 ? this.getChampionMastery(puuid, pickedChampionId) : Promise.resolve(0),
      this.getRecentMatches(puuid, maxMatches),
      this.getSummonerByPuuid(puuid),
    ]);

    if (summonerInfo?.summonerLevel && summonerInfo.summonerLevel > 0) {
      result.summonerLevel = summonerInfo.summonerLevel;
    }

    const solo =
      rankedList.find((e) => e.queueType === 'RANKED_SOLO_5x5') ||
      rankedList.find((e) => e.queueType === 'RANKED_FLEX_SR');

    if (solo && solo.tier) {
      const rawTier = String(solo.tier).toUpperCase();
      const rawDiv = String(solo.rank || '').toUpperCase();
      result.tier = rawTier;
      result.division =
        rawTier === 'MASTER' || rawTier === 'GRANDMASTER' || rawTier === 'CHALLENGER' || rawDiv === 'NA' || rawDiv === 'NONE'
          ? ''
          : rawDiv;
      result.lp = Number(solo.leaguePoints ?? 0);
      result.wins = Number(solo.wins ?? 0);
      result.losses = Number(solo.losses ?? 0);
      const total = result.wins + result.losses;
      result.winRate = total > 0 ? Number(((result.wins / total) * 100).toFixed(1)) : 0;
    }

    const analysis = analyzePlaystyle(records, pickedChampionId);
    if (analysis.recentGamesCount > 0) {
      result.recentGamesCount = analysis.recentGamesCount;
      result.avgKills = analysis.avgKills;
      result.avgDeaths = analysis.avgDeaths;
      result.avgAssists = analysis.avgAssists;
      result.avgCsPerMin = analysis.avgCsPerMin;
      result.avgVisionPerMin = analysis.avgVisionPerMin;
      result.playstyleTags = [...analysis.tags];
      if (!result.wins && !result.losses) {
        result.winRate = Number(analysis.winRate.toFixed(1));
      }
    }

    if (masteryPoints >= 100_000) {
      const kPts = Math.round(masteryPoints / 1000);
      result.playstyleTags = [
        {
          id: 'mastery-main',
          label: `Main (${kPts}k pkt)`,
          detail: `${masteryPoints.toLocaleString('pl-PL')} punktów maestrii na tej postaci`,
          tone: 'neutral',
        },
        ...(result.playstyleTags || []),
      ];
    }

    this.scoutCache.set(cacheKey, { at: Date.now(), data: result });
    return result;
  }
}
