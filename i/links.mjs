export const PUBLIC_URL = 'https://link.readytoheart.com/i/';
export const APP_STORE_URL = 'https://apps.apple.com/app/id6756533968';
export const PLAY_STORE_URL = 'https://play.google.com/store/apps/details?id=com.readytoheart.pongle';

const codePattern = /^[A-HJ-NP-Z2-9]{8}$/;
const channelPattern = /^[a-z0-9_-]{1,40}$/;

export function normalizeInviteCode(value) {
  if (typeof value !== 'string' || value.length > 40) return null;
  const normalized = value.trim().replace(/[\s-]/g, '').toUpperCase();
  return codePattern.test(normalized) ? normalized : null;
}

export function parseInviteLocation(location) {
  let url;
  try {
    url = new URL(location, PUBLIC_URL);
  } catch {
    return {code: null, channel: 'family_invite'};
  }
  const codes = url.searchParams.getAll('code');
  const code = codes.length === 1 ? normalizeInviteCode(codes[0]) : null;
  const channels = url.searchParams.getAll('c');
  const rawChannel = channels.length === 1 ? channels[0].toLowerCase() : '';
  const channel = channelPattern.test(rawChannel) ? rawChannel : 'family_invite';
  return {code, channel};
}

export function buildInviteLinks({code, channel} = {}) {
  const validCode = normalizeInviteCode(code);
  const validChannel = typeof channel === 'string' && channelPattern.test(channel)
    ? channel : 'family_invite';
  // Keep the path without a trailing slash for already installed app versions.
  const appUrl = new URL('https://link.readytoheart.com/i');
  const playUrl = new URL(PLAY_STORE_URL);
  const referrer = new URLSearchParams({utm_source: validChannel, utm_medium: 'family_invite'});
  if (validCode) {
    appUrl.searchParams.set('code', validCode);
    referrer.set('invite_code', validCode);
  }
  appUrl.searchParams.set('c', validChannel);
  playUrl.searchParams.set('referrer', referrer.toString());
  const androidAppUrl = validCode
    ? `intent://${appUrl.host}${appUrl.pathname}${appUrl.search}#Intent;scheme=https;package=com.readytoheart.pongle;S.browser_fallback_url=${encodeURIComponent(playUrl.toString())};end`
    : null;
  return {appUrl: validCode ? appUrl.toString() : null, androidAppUrl, appStoreUrl: APP_STORE_URL, playStoreUrl: playUrl.toString()};
}
