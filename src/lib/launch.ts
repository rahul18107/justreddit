/** Starter placements are $25 each; the five-placement pack is $100. Creators receive 95% for posts and 80% for comments. */
export const PLACEMENT_PRICE = 25;
export const PLATFORM_SHARE_LABEL = "5% for posts; 20% for comments";

export const packs = {
  starter: { name: "Starter", placements: 2, price: 2 * PLACEMENT_PRICE },
  five: { name: "Pack of 5", placements: 5, price: 100 },
  custom: { name: "Custom", startingPrice: 25 },
} as const;

export const launch = {
  /** Only list subreddits that already have vetted creators. Empty = none staffed yet. */
  liveSubreddits: [] as string[],
  onboardDate: "December 15, 2026",
};
