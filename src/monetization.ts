/**
 * Ads (Google AdMob) and the Pro purchase (RevenueCat + App Store) on phones. The browser uses
 * monetization.web.ts. Screens only call these functions, never an SDK directly.
 *
 * Needs a development or store build: Expo Go has neither SDK, so there everything falls back
 * to free rewards and (in development only) a free Pro unlock.
 *
 * Still to fill in:
 * - AD_UNITS.android and the Android app ID in app.json, once Fuselock is on Android (iOS is set up).
 *
 * RevenueCat setup: product `fuselock.pro` (non-consumable) in the Lifetime package of the
 * current offering, granting the `fuselock_pro` entitlement.
 */
import Constants, { ExecutionEnvironment } from 'expo-constants';
import { Platform } from 'react-native';

export type PurchaseResult = { ok: true } | { ok: false; reason: string; cancelled?: boolean };

/** Shown until the App Store's localized price loads. */
export const PRO_PRICE_LABEL = '$4.99';

/** Interstitial rules: none before level 10, at most one every 3 levels. */
export const INTERSTITIAL_MIN_LEVEL = 10;
export const INTERSTITIAL_EVERY = 3;

/** Fuselock's ad units from AdMob (ca-app-pub-…/…). Empty means Google's test ads. Development builds always use test ads. */
const AD_UNITS = {
  ios: { rewarded: 'ca-app-pub-1658158565882294/4374100407', interstitial: 'ca-app-pub-1658158565882294/8884191051' },
  android: { rewarded: '', interstitial: '' },
};

/** RevenueCat's public iOS key (appl_…). Public by design: safe to ship inside the app. */
const REVENUECAT_IOS_KEY: string = 'appl_qDjPOdEHPSXOuFTcjNbHAEozUXF';
const ENTITLEMENT = 'fuselock_pro';

/** How long a player waits for a rewarded ad that isn't loaded yet before getting the reward anyway. */
const AD_WAIT_MS = 6000;

const isExpoGo = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;
/** The ads SDK is in this build (not Expo Go). */
const ADS_AVAILABLE = !isExpoGo && (Platform.OS === 'ios' || Platform.OS === 'android');
/** A real store is available (Apple only for now). */
const STORE_AVAILABLE = Platform.OS === 'ios' && !isExpoGo && REVENUECAT_IOS_KEY !== '';

// The SDKs are loaded lazily so Expo Go, which lacks their native code, never touches them.
type AdsModule = typeof import('react-native-google-mobile-ads');
type PurchasesModule = typeof import('react-native-purchases');
/* eslint-disable @typescript-eslint/no-require-imports -- lazy on purpose, see above */
const adsSdk = (): AdsModule => require('react-native-google-mobile-ads');
const purchasesSdk = (): PurchasesModule => require('react-native-purchases');
/* eslint-enable @typescript-eslint/no-require-imports */

// ---------------------------------------------------------------------------------------------
// Ads

type FullscreenAd = {
  load(): void;
  show(): Promise<void>;
  loaded: boolean;
  destroy?(): void;
  addAdEventListener(type: string, listener: (payload?: unknown) => void): () => void;
};

let adsStarted: Promise<boolean> | null = null;
let rewarded: FullscreenAd | null = null;
let interstitial: FullscreenAd | null = null;

/** What happened while starting and loading ads, for the hidden diagnostics panel. */
const adsLog = {
  step: 'not started',
  consent: '',
  canRequestAds: null as boolean | null,
  tracking: '',
  rewarded: 'not requested',
  interstitial: 'not requested',
};

/** Records how an ad's load went: loaded, or Google's reason and message. */
function watchLoad(ad: FullscreenAd, kind: 'rewarded' | 'interstitial') {
  const { AdEventType, RewardedAdEventType } = adsSdk();
  adsLog[kind] = 'loading…';
  const loadedEvent = kind === 'rewarded' ? RewardedAdEventType.LOADED : AdEventType.LOADED;
  const offLoaded = ad.addAdEventListener(loadedEvent, () => {
    adsLog[kind] = 'loaded';
    offLoaded();
    offError();
  });
  const offError = ad.addAdEventListener(AdEventType.ERROR, (e) => {
    const err = e as { reason?: string; message?: string; phase?: string } | undefined;
    adsLog[kind] = `failed to ${err?.phase ?? 'load'}: ${err?.reason ?? 'unknown'}${err?.message ? ` (${err.message})` : ''}`;
    offLoaded();
    offError();
  });
}

function unitId(kind: 'rewarded' | 'interstitial'): string {
  const { TestIds } = adsSdk();
  const own = Platform.OS === 'ios' ? AD_UNITS.ios[kind] : AD_UNITS.android[kind];
  if (__DEV__ || !own) return kind === 'rewarded' ? TestIds.REWARDED : TestIds.INTERSTITIAL;
  return own;
}

/**
 * Starts ads once per launch: asks for consent where the law requires it (Google's form, shown
 * only in the EEA/UK and similar), then Apple's tracking prompt, then the SDK, then preloads one
 * rewarded and one interstitial ad. Resolves false when ads can't be shown on this device.
 */
function startAds(): Promise<boolean> {
  if (!ADS_AVAILABLE) return Promise.resolve(false);
  adsStarted ??= (async () => {
    try {
      const { default: mobileAds, AdsConsent } = adsSdk();
      // A failed consent check still lets ads run on the last known consent, as Google advises.
      adsLog.step = 'asking for consent';
      await AdsConsent.gatherConsent().catch((e: unknown) => {
        adsLog.consent = `check failed: ${String((e as Error)?.message ?? e)}`;
      });
      const info = await AdsConsent.getConsentInfo();
      adsLog.consent ||= info.status;
      adsLog.canRequestAds = info.canRequestAds;
      if (!info.canRequestAds) {
        adsLog.step = 'stopped: consent doesn’t allow ads';
        return false;
      }
      if (Platform.OS === 'ios') {
        adsLog.step = 'asking to track';
        // eslint-disable-next-line @typescript-eslint/no-require-imports -- lazy, like the SDKs
        const tracking = require('expo-tracking-transparency') as typeof import('expo-tracking-transparency');
        const permission = await tracking.requestTrackingPermissionsAsync().catch(() => null);
        adsLog.tracking = permission?.status ?? 'request failed';
      }
      adsLog.step = 'starting Google Mobile Ads';
      await mobileAds().initialize();
      adsLog.step = 'started';
      loadRewarded();
      loadInterstitial();
      return true;
    } catch (e) {
      adsLog.step = `failed: ${String((e as Error)?.message ?? e)}`;
      return false;
    }
  })();
  return adsStarted;
}

/**
 * Whether this player must be able to change their ad consent later (Google requires it in the
 * EEA, UK and similar regions). Screens show a "Privacy choices" link only when this is true.
 */
export async function privacyChoicesRequired(): Promise<boolean> {
  if (!ADS_AVAILABLE) return false;
  try {
    await startAds();
    const { AdsConsent, AdsConsentPrivacyOptionsRequirementStatus } = adsSdk();
    const info = await AdsConsent.getConsentInfo();
    return info.privacyOptionsRequirementStatus === AdsConsentPrivacyOptionsRequirementStatus.REQUIRED;
  } catch {
    return false;
  }
}

/**
 * A plain-text report of the ad setup on this device, for the hidden diagnostics panel (long-press
 * the Fuselock title on the home screen). Safe to show players: nothing in it is secret.
 */
export async function adsDiagnostics(): Promise<string> {
  if (!ADS_AVAILABLE) return 'Ads aren’t available in this build (Expo Go or the web).';
  let idfa = 'n/a';
  if (Platform.OS === 'ios') {
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports -- lazy, like the SDKs
      const tracking = require('expo-tracking-transparency') as typeof import('expo-tracking-transparency');
      idfa = tracking.getAdvertisingId() ?? 'none';
      adsLog.tracking = (await tracking.getTrackingPermissionsAsync()).status;
    } catch {
      idfa = 'unavailable';
    }
  }
  return [
    `Startup: ${adsLog.step}`,
    `Consent: ${adsLog.consent || '—'} · can request ads: ${adsLog.canRequestAds ?? '—'}`,
    `Tracking: ${adsLog.tracking || '—'}`,
    `Advertising ID: ${idfa}`,
    `Ad units: ${__DEV__ ? 'Google test units (development build)' : 'Fuselock’s own'}`,
    `Hint and Continues: ${adsLog.rewarded}`,
    `Between Levels: ${adsLog.interstitial}`,
  ].join('\n');
}

/** Opens Google's Ad Inspector. It only opens on devices registered as test devices in AdMob. */
export async function openAdInspector(): Promise<string | null> {
  if (!ADS_AVAILABLE) return 'Ads aren’t available in this build.';
  try {
    await adsSdk().default().openAdInspector();
    return null;
  } catch (e) {
    return String((e as Error)?.message ?? e);
  }
}

/** Opens Google's consent form again so the player can change their choice. */
export async function showPrivacyChoices(): Promise<void> {
  if (!ADS_AVAILABLE) return;
  try {
    await adsSdk().AdsConsent.showPrivacyOptionsForm();
  } catch {
    // Nothing to show (or no connection); the player keeps their current choice.
  }
}

function loadRewarded() {
  const { RewardedAd } = adsSdk();
  rewarded?.destroy?.();
  rewarded = RewardedAd.createForAdRequest(unitId('rewarded')) as unknown as FullscreenAd;
  watchLoad(rewarded, 'rewarded');
  rewarded.load();
}

function loadInterstitial() {
  const { InterstitialAd } = adsSdk();
  interstitial?.destroy?.();
  interstitial = InterstitialAd.createForAdRequest(unitId('interstitial')) as unknown as FullscreenAd;
  watchLoad(interstitial, 'interstitial');
  interstitial.load();
}

/** Waits up to `ms` for an ad to finish loading. */
async function waitLoaded(ad: FullscreenAd | null, ms: number): Promise<boolean> {
  const end = Date.now() + ms;
  while (ad && !ad.loaded && Date.now() < end) await delay(200);
  return !!ad?.loaded;
}

/** Shows a fullscreen ad and resolves when it closes. `earned` is whether a reward was granted. */
/** If an ad hasn't opened this long after asking to show it, give up so the game never stalls. */
const OPEN_TIMEOUT_MS = 8000;

/**
 * Shows a fullscreen ad and resolves when it closes. `earned` is whether a reward was granted.
 * Never rejects and never hangs: any error, or an ad that doesn't open in time, resolves with
 * `shown: false` so the caller can carry on.
 */
function showAndWait(ad: FullscreenAd, kind: 'rewarded' | 'interstitial'): Promise<{ earned: boolean; shown: boolean }> {
  return new Promise((resolve) => {
    let earned = false;
    let finished = false;
    const offs: (() => void)[] = [];
    let timer: ReturnType<typeof setTimeout> | undefined;
    function done(shown: boolean) {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      offs.forEach((off) => off());
      resolve({ earned, shown });
    }
    try {
      const { AdEventType, RewardedAdEventType } = adsSdk();
      // Reward events exist only on rewarded ads; the library throws if an interstitial listens for one.
      if (kind === 'rewarded') offs.push(ad.addAdEventListener(RewardedAdEventType.EARNED_REWARD, () => (earned = true)));
      offs.push(
        ad.addAdEventListener(AdEventType.OPENED, () => clearTimeout(timer)),
        ad.addAdEventListener(AdEventType.CLOSED, () => done(true)),
        ad.addAdEventListener(AdEventType.ERROR, () => done(false)),
      );
      timer = setTimeout(() => done(false), OPEN_TIMEOUT_MS);
      ad.show().catch(() => done(false));
    } catch {
      done(false);
    }
  });
}

/**
 * Shows a rewarded ad. Resolves true if the player earned the reward. If no ad can be shown
 * (no consent, no connection, nothing to fill), the player gets the reward anyway rather than
 * being stuck.
 */
export async function showRewardedAd(): Promise<boolean> {
  try {
    if (!(await startAds())) return true;
    if (!(await waitLoaded(rewarded, AD_WAIT_MS))) {
      loadRewarded();
      return true;
    }
    const { earned, shown } = await showAndWait(rewarded!, 'rewarded');
    loadRewarded(); // ready for next time
    return shown ? earned : true;
  } catch {
    return true; // an ad problem never costs the player their hint or continue
  }
}

/** Call when the player leaves a finished level. Never during the Daily Fuse. */
export async function maybeShowInterstitial(levelNumber: number, isPro: boolean): Promise<void> {
  if (isPro) return;
  if (levelNumber < INTERSTITIAL_MIN_LEVEL) return;
  if (levelNumber % INTERSTITIAL_EVERY !== 0) return;
  try {
    if (!(await startAds()) || !interstitial?.loaded) return; // never make the player wait for one
    await showAndWait(interstitial, 'interstitial');
    loadInterstitial();
  } catch {
    // An ad problem must never stop the player moving on.
  }
}

// ---------------------------------------------------------------------------------------------
// Pro purchase

let configured = false;
function store() {
  if (!STORE_AVAILABLE) return null;
  const { default: Purchases, LOG_LEVEL } = purchasesSdk();
  if (!configured) {
    if (__DEV__) {
      // RevenueCat reports sandbox hiccups as console errors, which Expo shows as a red screen.
      // Log them as warnings instead; each failure is already handled below.
      Purchases.setLogHandler((level, message) => {
        if (level === LOG_LEVEL.ERROR || level === LOG_LEVEL.WARN) console.warn(`[RevenueCat] ${message}`);
      });
    }
    Purchases.configure({ apiKey: REVENUECAT_IOS_KEY });
    configured = true;
  }
  return Purchases;
}

/**
 * A plain-language reason for a RevenueCat error, ending in its code for support emails.
 * Codes: https://www.revenuecat.com/docs/test-and-launch/errors
 */
function explain(e: unknown, fallback: string): string {
  const code = String((e as { code?: string | number } | null)?.code ?? '');
  const tag = code ? ` (code ${code})` : '';
  switch (code) {
    case '3':
      return `Purchases are turned off on this device. Check Settings → Screen Time → Content & Privacy Restrictions.${tag}`;
    case '5':
    case '23':
      return `Pro isn't available from the App Store right now. Please try again later.${tag}`;
    case '6':
      return `This Apple Account already owns Pro. Tap Restore purchase to unlock it.${tag}`;
    case '10':
    case '35':
      return `Couldn't reach the App Store. Check your connection and try again.${tag}`;
    case '20':
      return `Your purchase is waiting for approval. Pro unlocks as soon as it's approved.${tag}`;
    case '2':
    case '32':
      return `The App Store had a problem. Please try again in a moment.${tag}`;
    default:
      return `${fallback}${tag}`;
  }
}

type CustomerInfo = import('react-native-purchases').CustomerInfo;
const ownsPro = (info: CustomerInfo) => typeof info.entitlements.active[ENTITLEMENT] !== 'undefined';

async function proPackage() {
  const p = store();
  if (!p) return null;
  const current = (await p.getOfferings()).current;
  if (!current) return null;
  const { PACKAGE_TYPE } = purchasesSdk();
  return current.lifetime ?? current.availablePackages.find((pkg) => pkg.packageType === PACKAGE_TYPE.LIFETIME) ?? null;
}

/** Starts ads and the store once at launch. */
export async function startMonetization(): Promise<void> {
  store();
  await startAds();
}

/** The App Store's localized price for Pro, e.g. "$4.99", or null if unknown. */
export async function getProPrice(): Promise<string | null> {
  try {
    return (await proPackage())?.product.priceString ?? null;
  } catch {
    return null;
  }
}

/** Whether this Apple account owns Pro, checked quietly at launch. Null when the store can't say. */
export async function checkProOwned(): Promise<boolean | null> {
  const p = store();
  if (!p) return null;
  try {
    return ownsPro(await p.getCustomerInfo());
  } catch {
    return null;
  }
}

/** Buys the one-time Pro unlock. */
export async function purchasePro(): Promise<PurchaseResult> {
  const p = store();
  if (!p) {
    // No store in this build. Development builds unlock Pro for free so the paywall can be tried.
    if (__DEV__) return { ok: true };
    return { ok: false, reason: 'Purchases aren’t available on this device yet.' };
  }
  try {
    const pkg = await proPackage();
    if (!pkg) return { ok: false, reason: 'Couldn’t load Pro from the App Store. Check your connection and try again.' };
    const { customerInfo } = await p.purchasePackage(pkg);
    return ownsPro(customerInfo)
      ? { ok: true }
      : { ok: false, reason: 'The purchase didn’t go through. You haven’t been charged.' };
  } catch (e) {
    if ((e as { userCancelled?: boolean | null }).userCancelled) return { ok: false, reason: '', cancelled: true };
    return { ok: false, reason: explain(e, 'The purchase didn’t go through. Please try again.') };
  }
}

/** Restores Pro for players who reinstall or switch devices. Only from a button tap. */
export async function restorePurchases(): Promise<PurchaseResult> {
  const p = store();
  if (!p) return { ok: false, reason: 'We couldn’t find a Pro purchase on this account.' };
  try {
    return ownsPro(await p.restorePurchases())
      ? { ok: true }
      : { ok: false, reason: 'We couldn’t find a Pro purchase for this Apple Account.' };
  } catch (e) {
    return { ok: false, reason: explain(e, 'Couldn’t reach the App Store. Check your connection and try again.') };
  }
}

function delay(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
