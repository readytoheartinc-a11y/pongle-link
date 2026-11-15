import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {buildInviteLinks, normalizeInviteCode, parseInviteLocation} from '../i/links.mjs';

test('family invite accepts one bounded code and normalized channel on both slash paths', () => {
  assert.equal(normalizeInviteCode('abcd-2345'), 'ABCD2345');
  for (const path of ['/i', '/i/']) {
    assert.deepEqual(parseInviteLocation(`https://link.readytoheart.com${path}?code=abcd2345&c=KAKAO`), {code: 'ABCD2345', channel: 'kakao'});
  }
  for (const input of ['ABCDEFG0', 'ABCDEFG1', 'ABCDEFGI', 'ＡＢＣＤ２３４５', '<script>', 'x'.repeat(41)]) {
    assert.equal(normalizeInviteCode(input), null);
  }
  assert.equal(parseInviteLocation('https://link.readytoheart.com/i?code=ABCD2345&code=EFGH6789').code, null);
  assert.equal(parseInviteLocation('https://link.readytoheart.com/i?code=ABCD2345&c=one&c=two').channel, 'family_invite');
});

test('Android app launch targets existing HTTPS route and Play referrer retains invite', () => {
  const links = buildInviteLinks({code: 'ABCD2345', channel: 'kakao'});
  assert.equal(links.appUrl, 'https://link.readytoheart.com/i?code=ABCD2345&c=kakao');
  const referrer = new URLSearchParams(new URL(links.playStoreUrl).searchParams.get('referrer'));
  assert.deepEqual([...referrer], [['utm_source', 'kakao'], ['utm_medium', 'family_invite'], ['invite_code', 'ABCD2345']]);
  assert.equal(links.androidAppUrl, `intent://link.readytoheart.com/i?code=ABCD2345&c=kakao#Intent;scheme=https;package=com.readytoheart.pongle;S.browser_fallback_url=${encodeURIComponent(links.playStoreUrl)};end`);
  assert.equal(new URL(links.appStoreUrl).host, 'apps.apple.com');
  assert.equal(links.appStoreUrl.includes('ABCD2345'), false);
});

test('invalid input cannot inject redirects, app intent parameters or an automatic invite', () => {
  const entry = parseInviteLocation('https://link.readytoheart.com/i?code=%3Cscript%3E&c=hi%3Bscheme%3Devil&next=https://evil.example');
  assert.deepEqual(entry, {code: null, channel: 'family_invite'});
  const links = buildInviteLinks(entry);
  assert.equal(links.appUrl, null);
  assert.equal(links.androidAppUrl, null);
  assert.equal(Object.values(links).join('').includes('evil.example'), false);
  assert.equal(new URLSearchParams(new URL(links.playStoreUrl).searchParams.get('referrer')).has('invite_code'), false);
});

test('page keeps metadata generic and only copies after a click with no automatic navigation', async () => {
  const html = await readFile(new URL('../i/index.html', import.meta.url), 'utf8');
  const script = await readFile(new URL('../i/page.mjs', import.meta.url), 'utf8');
  assert.match(html, /<meta name="referrer" content="no-referrer">/);
  assert.match(html, /og:url" content="https:\/\/link\.readytoheart\.com\/i\/"/);
  assert.equal(/innerHTML|outerHTML|document\.write|clipboard\.read|setTimeout|fetch\(|location\.(?:href\s*=|replace|assign)/.test(script), false);
  assert.match(script, /\.textContent = entry\.code/);
  assert.match(script, /addEventListener\('click', async/);
  assert.equal(html.includes('ABCD2345'), false);
});
