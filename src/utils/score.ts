export type ScoreLabel = "DA OTTIMIZZARE" | "QUASI PRONTO" | "OTTIMIZZATO";

// "OTTIMIZZATO" only when nothing applicable is left: at 90% the Categories
// screen still lists items as "Da ottimizzare", and the label must not contradict it.
export function scoreLabel(score: number): ScoreLabel {
  if (score >= 100) return "OTTIMIZZATO";
  if (score >= 60) return "QUASI PRONTO";
  return "DA OTTIMIZZARE";
}

export function computeScore(optimized: number, applicable: number): number {
  if (applicable <= 0) return 100;
  return Math.round((optimized / applicable) * 100);
}
