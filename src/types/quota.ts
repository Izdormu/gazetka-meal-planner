export type QuotaBucket = {
  used: number;
  limit: number;
  remaining: number;
};

export type UserAiQuota = {
  isUnlimited: boolean;
  plans: QuotaBucket;
  swaps: QuotaBucket;
};
