export const BAYESIAN_PRIOR = 0.65;
export const BAYESIAN_WEIGHT_M = 5;
export const COMMUNITY_HIT_MIN_VOTES = 3;
export const COMMUNITY_HIT_MIN_SCORE = 0.72;

function toNonNegativeInt(value: number): number {
  if (!Number.isFinite(value) || value <= 0) {
    return 0;
  }
  return Math.floor(value);
}

/**
 * Computes a Bayesian-smoothed quality score matching Postgres `recompute_recipe_score`:
 *   (likes + m * prior) / (likes + dislikes + m)
 */
export function computeBayesianQualityScore(
  likes: number,
  dislikes: number,
  prior: number = BAYESIAN_PRIOR,
  m: number = BAYESIAN_WEIGHT_M
): number {
  const safeLikes = toNonNegativeInt(likes);
  const safeDislikes = toNonNegativeInt(dislikes);
  const safeM = Number.isFinite(m) && m > 0 ? m : BAYESIAN_WEIGHT_M;
  const safePrior =
    Number.isFinite(prior) && prior >= 0 && prior <= 1 ? prior : BAYESIAN_PRIOR;

  const raw = (safeLikes + safeM * safePrior) / (safeLikes + safeDislikes + safeM);
  return Math.round(raw * 10_000) / 10_000;
}

/**
 * Returns true only when a recipe has enough beta-scale votes (>= 3) AND
 * meets the Bayesian quality threshold (>= 0.72) so 1-vote dishes never show "100%".
 */
export function shouldShowCommunityHitBadge(
  likes: number,
  dislikes: number
): boolean {
  const safeLikes = toNonNegativeInt(likes);
  const safeDislikes = toNonNegativeInt(dislikes);
  const totalVotes = safeLikes + safeDislikes;
  if (totalVotes < COMMUNITY_HIT_MIN_VOTES) {
    return false;
  }
  return computeBayesianQualityScore(safeLikes, safeDislikes) >= COMMUNITY_HIT_MIN_SCORE;
}
