/**
 * Monetization seam. Everything ads and purchases go through these functions, so the
 * screens never import an SDK directly.
 *
 * These are stubs so the app runs in Expo Go today. To go live (needs a development build):
 *   Ads:       npx expo install react-native-google-mobile-ads
 *              → showRewardedAd: load a RewardedAd, resolve true on EARNED_REWARD.
 *              → maybeShowInterstitial: load/show an InterstitialAd.
 *   Purchases: npx expo install react-native-purchases   (RevenueCat)
 *              → purchasePro: Purchases.purchasePackage(<lifetime "pro" package>).
 *              → restorePurchases: Purchases.restorePurchases(), check the "pro" entitlement.
 */

export const PRO_PRICE_LABEL = '$4.99';

/** Interstitial rules from the plan: none before level 10, at most one every 3 levels. */
export const INTERSTITIAL_MIN_LEVEL = 10;
export const INTERSTITIAL_EVERY = 3;

/** Shows a rewarded ad. Resolves true only if the player earned the reward. */
export async function showRewardedAd(): Promise<boolean> {
  // TODO: replace with a real rewarded ad.
  await delay(600);
  return true;
}

/** Call after a level is finished. Never call during the Daily Fuse. */
export async function maybeShowInterstitial(levelNumber: number, isPro: boolean): Promise<void> {
  if (isPro) return;
  if (levelNumber < INTERSTITIAL_MIN_LEVEL) return;
  if (levelNumber % INTERSTITIAL_EVERY !== 0) return;
  // TODO: show a real interstitial here.
}

/** Buys the one-time Pro unlock. Resolves true on success. */
export async function purchasePro(): Promise<boolean> {
  // TODO: replace with RevenueCat. The stub "succeeds" so you can test Pro in development.
  await delay(600);
  return true;
}

/** Restores Pro for players who reinstall or switch devices. */
export async function restorePurchases(): Promise<boolean> {
  // TODO: replace with RevenueCat.
  await delay(400);
  return false;
}

function delay(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
