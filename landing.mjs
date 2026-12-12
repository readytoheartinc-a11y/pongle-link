const TRACK_URL = 'https://us-central1-feeli-v3.cloudfunctions.net/trackAcquisitionClick';
const STORES = {
  android: 'https://play.google.com/store/apps/details?id=com.readytoheart.pongle',
  ios: 'https://apps.apple.com/kr/app/id6756533968',
  web: 'https://www.readytoheart.com/',
};

// Use only the public pt and approved ppid values from App Store Connect.
const APPLE = {
  providerToken: null,
  productPageIds: {},
};
const LEGACY_SOURCES = new Set(['family_invite', 'direct', 'organic', 'unknown']);

function platformFor(ua, touches) {
  if (/android/i.test(ua)) return 'android';
  if (/iphone|ipad|ipod/i.test(ua) || (/macintosh/i.test(ua) && touches > 1)) return 'ios';
  return 'web';
}

async function recordClick(campaign, platform, send, timeoutMs) {
  let timer;
  try {
    const request = send(TRACK_URL, {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({campaign, platform}),
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      redirect: 'error',
      keepalive: true,
    }).then(response => response.ok ? response.json() : null);
    // Bound the complete request (including parsing); a cold backend must
    // never keep visitors on this page. Late clicks cannot change the URL.
    const result = await Promise.race([
      request,
      new Promise(resolve => { timer = setTimeout(resolve, timeoutMs, null); }),
    ]);
    const id = result?.clickId;
    return typeof id === 'string' && /^[a-f0-9]{32}$/.test(id) ? id : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function destination({
  search, userAgent, maxTouchPoints, pathname = '/', apple = APPLE,
  send = globalThis.fetch, timeoutMs = 900,
}) {
  const platform = platformFor(userAgent, maxTouchPoints);
  const url = new URL(STORES[platform]);
  // iOS /go/ is the Open destination of a custom product page. When the
  // app cannot handle it, do not count another click or reopen that page.
  if (platform === 'ios' && !['/', '/index.html'].includes(pathname)) return url.href;
  const values = new URLSearchParams(search).getAll('c');
  if (values.length !== 1) return url.href;

  const tag = values[0];
  const legacy = LEGACY_SOURCES.has(tag);
  if (!legacy && (tag.length > 40 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(tag))) return url.href;
  const campaign = legacy ? null : tag;
  const clickId = campaign ? await recordClick(campaign, platform, send, timeoutMs) : null;

  if (platform === 'ios') {
    if (!campaign) return url.href;
    if (campaign.length <= 30 && /^[1-9][0-9]*$/.test(apple.providerToken)) {
      url.searchParams.set('pt', apple.providerToken);
      url.searchParams.set('ct', campaign);
      url.searchParams.set('mt', '8');
    }
    const pageId = apple.productPageIds?.[campaign];
    if (/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(pageId)) {
      url.searchParams.set('ppid', pageId);
    }
    return url.href;
  }

  const params = new URLSearchParams({utm_source: tag.split('-')[0], utm_medium: 'onelink'});
  if (campaign) params.set('utm_campaign', campaign);
  if (platform === 'android') {
    if (clickId) params.set('click_id', clickId);
    url.searchParams.set('referrer', params.toString());
  } else {
    url.search = params.toString();
  }
  return url.href;
}

if (typeof window !== 'undefined') {
  destination({
    search: location.search,
    pathname: location.pathname,
    userAgent: navigator.userAgent,
    maxTouchPoints: navigator.maxTouchPoints,
  }).then(url => location.replace(url));
}
