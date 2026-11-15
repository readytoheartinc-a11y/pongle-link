export const PUBLIC_URL = 'https://link.readytoheart.com/club/';
export const APP_STORE_URL = 'https://apps.apple.com/app/id6756533968';
export const PLAY_STORE_URL = 'https://play.google.com/store/apps/details?id=com.readytoheart.pongle';

const campaignPattern = /^[a-z0-9](?:[a-z0-9-]{0,38}[a-z0-9])?$/;

export function normalizeCampaign(value) {
  return typeof value === 'string' && campaignPattern.test(value) ? value : null;
}

export function normalizeCoupon(value) {
  if (typeof value !== 'string' || value.length > 80) return null;
  const normalized = value.toUpperCase().replace(/[\s-]/g, '');
  return /^[A-Z0-9]{20,40}$/.test(normalized) ? normalized : null;
}

export function parsePromotionLocation(location) {
  let url;
  try {
    url = new URL(location, PUBLIC_URL);
  } catch {
    return {campaign: null, code: null, invalidCode: false};
  }
  const campaigns = url.searchParams.getAll('campaign');
  const campaign = campaigns.length === 1 ? normalizeCampaign(campaigns[0]) : null;
  const fragment = new URLSearchParams(url.hash.slice(1));
  const codes = fragment.getAll('code');
  const code = codes.length === 1 ? normalizeCoupon(codes[0]) : null;
  // Query-string codes are deliberately never accepted or moved to the fragment.
  const invalidCode = url.searchParams.has('code') || (codes.length > 0 && !code);
  return {campaign, code: invalidCode ? null : code, invalidCode};
}

export function buildPromotionLinks({campaign, code} = {}) {
  const validCampaign = normalizeCampaign(campaign);
  const validCode = normalizeCoupon(code);
  const publicUrl = new URL(PUBLIC_URL);
  const appUrl = new URL('pongle://club');
  const playUrl = new URL(PLAY_STORE_URL);
  const referrer = new URLSearchParams({pong_club: '1', utm_source: 'pong-club', utm_medium: 'promotion'});
  if (validCampaign) {
    publicUrl.searchParams.set('campaign', validCampaign);
    appUrl.searchParams.set('campaign', validCampaign);
    referrer.set('utm_campaign', validCampaign);
  }
  if (validCode) {
    const fragment = new URLSearchParams({code: validCode}).toString();
    publicUrl.hash = fragment;
    appUrl.hash = fragment;
  }
  playUrl.searchParams.set('referrer', referrer.toString());
  return {
    publicUrl: publicUrl.toString(),
    appUrl: appUrl.toString(),
    appStoreUrl: APP_STORE_URL,
    playStoreUrl: playUrl.toString(),
  };
}
