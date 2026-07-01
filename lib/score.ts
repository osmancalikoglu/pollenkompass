import type { Level, PollenType } from "./regions";

const DEDUCTION: Record<Level, number> = { low: 0, medium: 18, high: 38 };

export interface DayScoreInput {
  type: PollenType;
  level: Level;
}

export interface DayScore {
  score: number;
  worstLevel: Level;
  worstType: PollenType | null;
}

const LEVEL_RANK: Record<Level, number> = { low: 0, medium: 1, high: 2 };

/** Kullanıcının hassas olduğu polenlerin bir günkü seviyelerinden 0-100 "Rausgehen-Score" hesaplar. */
export function computeDayScore(inputs: DayScoreInput[]): DayScore {
  if (inputs.length === 0) return { score: 100, worstLevel: "low", worstType: null };

  let worst = inputs[0];
  let sumOthers = 0;
  for (const input of inputs) {
    if (LEVEL_RANK[input.level] > LEVEL_RANK[worst.level]) worst = input;
  }
  for (const input of inputs) {
    if (input.type !== worst.type) sumOthers += DEDUCTION[input.level];
  }

  const score = Math.max(0, Math.min(100, 100 - DEDUCTION[worst.level] - 0.3 * sumOthers));
  return { score: Math.round(score), worstLevel: worst.level, worstType: worst.type };
}

export function scoreStateLabel(score: number): string {
  if (score >= 70) return "Gut — kurzer Spaziergang möglich";
  if (score >= 40) return "Mittel — mit Vorsicht nach draußen";
  return "Schlecht — Medikament nicht vergessen";
}

export function scoreStateLevel(score: number): Level {
  if (score >= 70) return "low";
  if (score >= 40) return "medium";
  return "high";
}
