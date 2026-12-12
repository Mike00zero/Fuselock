/**
 * Monetization in the browser, where there are no ads or App Store: rewards are free and Pro
 * unlocks for free in development. Phones use monetization.ts. Both files export the same API.
 */

export type PurchaseResult = { ok: true } | { ok: false; reason: string; cancelled?: boolean };

export const PRO_PRICE_LABEL = '$4.99';

/** Interstitial rules: none before level 10, at most one every 3 levels. */
export const INTERSTITIAL_MIN_LEVEL = 10;
export const INTERSTITIAL_EVERY = 3;

/** Nothing to start in the browser. */
export async function startMonetization(): Promise<void> {}

/** No ads here, so the reward is free. */
export async function showRewardedAd(): Promise<boolean> {
  await delay(300);
  return true;
}

export async function maybeShowInterstitial(_levelNumber: number, _isPro: boolean): Promise<void> {}

/** No ads in the browser, so there's no consent to change. */
export async function privacyChoicesRequired(): Promise<boolean> {
  return false;
}

export async function showPrivacyChoices(): Promise<void> {}

export async function adsDiagnostics(): Promise<string> {
  return 'Ads aren’t available on the web.';
}

export async function openAdInspector(): Promise<string | null> {
  return 'Ads aren’t available on the web.';
}

export async function getProPrice(): Promise<string | null> {
  return null;
}

export async function checkProOwned(): Promise<boolean | null> {
  return null;
}

export async function purchasePro(): Promise<PurchaseResult> {
  if (__DEV__) return { ok: true };
  return { ok: false, reason: 'Pro is bought in the iPhone app.' };
}

export async function restorePurchases(): Promise<PurchaseResult> {
  return { ok: false, reason: 'Pro is restored in the iPhone app.' };
}

function delay(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
