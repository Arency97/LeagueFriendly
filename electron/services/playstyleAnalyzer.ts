import { PlaystyleTag } from '../../src/shared/types';

export interface SimpleMatchRecord {
  championId: number;
  win: boolean;
  kills: number;
  deaths: number;
  assists: number;
  cs: number;
  visionScore: number;
  durationSec: number;
  firstBloodKill?: boolean;
  queueId?: number;
}

export interface PlaystyleAnalysis {
  recentGamesCount: number;
  wins: number;
  losses: number;
  winRate: number;
  avgKills: number;
  avgDeaths: number;
  avgAssists: number;
  avgCsPerMin: number;
  avgVisionPerMin: number;
  tags: PlaystyleTag[];
}

export function analyzePlaystyle(
  matches: SimpleMatchRecord[],
  pickedChampionId?: number
): PlaystyleAnalysis {
  const recent = matches.slice(0, 20);
  if (recent.length === 0) {
    return {
      recentGamesCount: 0,
      wins: 0,
      losses: 0,
      winRate: 0,
      avgKills: 0,
      avgDeaths: 0,
      avgAssists: 0,
      avgCsPerMin: 0,
      avgVisionPerMin: 0,
      tags: [],
    };
  }

  const count = recent.length;
  let wins = 0;
  let totalKills = 0;
  let totalDeaths = 0;
  let totalAssists = 0;
  let totalCsPerMin = 0;
  let totalVisionPerMin = 0;
  let visionGames = 0;
  let firstBloods = 0;
  let pickedChampGames = 0;

  for (const m of recent) {
    if (m.win) wins += 1;
    totalKills += m.kills;
    totalDeaths += m.deaths;
    totalAssists += m.assists;
    const mins = Math.max(m.durationSec / 60, 1);
    totalCsPerMin += m.cs / mins;
    const isAram = m.queueId === 450;
    if (!isAram) {
      totalVisionPerMin += m.visionScore / mins;
      visionGames += 1;
    }
    if (m.firstBloodKill) firstBloods += 1;
    if (pickedChampionId && m.championId === pickedChampionId) {
      pickedChampGames += 1;
    }
  }

  const losses = count - wins;
  const winRate = (wins / count) * 100;
  const avgKills = totalKills / count;
  const avgDeaths = totalDeaths / count;
  const avgAssists = totalAssists / count;
  const avgCsPerMin = totalCsPerMin / count;
  const avgVisionPerMin = visionGames > 0 ? totalVisionPerMin / visionGames : 0;

  // Compute current streak from newest match
  const firstResult = recent[0].win;
  let streak = 0;
  for (const m of recent) {
    if (m.win === firstResult) streak += 1;
    else break;
  }

  const tags: PlaystyleTag[] = [];

  if (pickedChampionId && count >= 4 && pickedChampGames / count >= 0.5) {
    tags.push({
      id: 'otp',
      label: 'OTP / Main',
      detail: `${pickedChampGames}/${count} ostatnich gier tą postacią`,
      tone: 'neutral',
    });
  }

  if (streak >= 3) {
    tags.push({
      id: firstResult ? 'win-streak' : 'loss-streak',
      label: firstResult ? `Seria wygranych (${streak}x)` : `Seria porażek (${streak}x)`,
      detail: firstResult
        ? `Wygrywa ${streak} gier z rzędu`
        : `Przegrywa ${streak} gier z rzędu`,
      tone: firstResult ? 'positive' : 'negative',
    });
  }

  if (avgCsPerMin >= 7.5) {
    tags.push({
      id: 'farm-machine',
      label: 'Maszyna do farmy',
      detail: `Średnio ${avgCsPerMin.toFixed(1)} CS/min w ostatnich ${count} grach`,
      tone: 'positive',
    });
  }

  if (visionGames >= 3) {
    if (avgVisionPerMin >= 1.35) {
      tags.push({
        id: 'vision-master',
        label: 'Mistrz wizji',
        detail: `Średnio ${avgVisionPerMin.toFixed(2)} wizji/min`,
        tone: 'positive',
      });
    } else if (avgVisionPerMin < 0.65) {
      tags.push({
        id: 'low-vision',
        label: 'Słaba wizja',
        detail: `Średnio tylko ${avgVisionPerMin.toFixed(2)} wizji/min`,
        tone: 'negative',
      });
    }
  }

  if (avgDeaths >= 7.0) {
    tags.push({
      id: 'high-deaths',
      label: 'Często ginie',
      detail: `Średnio ${avgDeaths.toFixed(1)} śmierci na mecz`,
      tone: 'negative',
    });
  } else if (avgDeaths <= 3.2 && count >= 3) {
    tags.push({
      id: 'safe-player',
      label: 'Bezpieczny gracz',
      detail: `Średnio tylko ${avgDeaths.toFixed(1)} śmierci na mecz`,
      tone: 'positive',
    });
  }

  if (avgKills >= 8.5) {
    tags.push({
      id: 'aggressive',
      label: 'Agresywny',
      detail: `Średnio ${avgKills.toFixed(1)} zabójstw na mecz`,
      tone: 'positive',
    });
  }

  if (count >= 4 && firstBloods / count >= 0.25) {
    tags.push({
      id: 'first-blood',
      label: 'Pierwsza krew',
      detail: `Zdobył pierwszą krew w ${Math.round((firstBloods / count) * 100)}% gier`,
      tone: 'positive',
    });
  }

  return {
    recentGamesCount: count,
    wins,
    losses,
    winRate,
    avgKills,
    avgDeaths,
    avgAssists,
    avgCsPerMin,
    avgVisionPerMin,
    tags,
  };
}
