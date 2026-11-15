import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {APP_STORE_URL, buildPromotionLinks, normalizeCampaign, normalizeCoupon, parsePromotionLocation, PUBLIC_URL} from '../club/links.mjs';

const code = 'PONG0123456789ABCDEF0123456789ABCDEF';

test('normalizes only bounded alphanumeric coupons and lowercase campaign slugs', () => {
  assert.equal(normalizeCoupon('pong-0123456789abcdef 0123456789abcdef'), code);
  for (const invalid of ['<script>alert(1)</script>', 'PONG', 'a'.repeat(41), ' '.repeat(81), 'Ａ'.repeat(20), 'PONG0123456789ABCDEF/0123456789ABCDEF']) assert.equal(normalizeCoupon(invalid), null);
  for (const valid of ['launch', 'oct-2026', 'a', 'a'.repeat(40)]) assert.equal(normalizeCampaign(valid), valid);
  for (const invalid of ['UPPER', '-launch', 'launch-', 'a'.repeat(41), 'a b', 'a/b', 'a?code=secret', '<script>']) assert.equal(normalizeCampaign(invalid), null);
});

test('accepts a coupon exclusively from a unique fragment parameter', () => {
  assert.deepEqual(parsePromotionLocation(`${PUBLIC_URL}?campaign=launch#code=${code}`), {campaign: 'launch', code, invalidCode: false});
  for (const url of [`${PUBLIC_URL}?code=${code}`, `${PUBLIC_URL}?code=bad#code=${code}`, `${PUBLIC_URL}#code=${code}&code=${code}`, `${PUBLIC_URL}#code=%3Cscript%3E`]) {
    assert.equal(parsePromotionLocation(url).code, null);
    assert.equal(parsePromotionLocation(url).invalidCode, true);
  }
  assert.deepEqual(parsePromotionLocation(`${PUBLIC_URL}?campaign=one&campaign=two&next=https://evil.example#ignored=x`), {campaign: null, code: null, invalidCode: false});
});

test('keeps coupon secrets only in public/app fragments, never in store/referrer URLs', () => {
  const links = buildPromotionLinks({campaign: 'launch-2026', code});
  assert.equal(links.publicUrl, `${PUBLIC_URL}?campaign=launch-2026#code=${code}`);
  assert.equal(links.appUrl, `pongle://club?campaign=launch-2026#code=${code}`);
  assert.equal(links.appStoreUrl, APP_STORE_URL);
  const play = new URL(links.playStoreUrl);
  const referrer = new URLSearchParams(play.searchParams.get('referrer'));
  assert.equal(play.host, 'play.google.com');
  assert.equal(play.searchParams.get('id'), 'com.readytoheart.pongle');
  assert.deepEqual([...referrer], [['pong_club', '1'], ['utm_source', 'pong-club'], ['utm_medium', 'promotion'], ['utm_campaign', 'launch-2026']]);
  assert.equal(play.hash, '');
  assert.equal(links.playStoreUrl.includes(code), false);
  assert.equal(links.appStoreUrl.includes(code), false);
  assert.equal(new URL(links.publicUrl).searchParams.has('code'), false);
  assert.equal(new URL(links.appUrl).searchParams.has('code'), false);
});

test('ignores unknown queries and cannot create external redirects or HTML from user input', () => {
  const entry = parsePromotionLocation(`${PUBLIC_URL}?campaign=%3Cscript%3E&redirect=https://evil.example&next=pongle://logout#code=%3Csvg/onload=alert(1)%3E`);
  const links = buildPromotionLinks(entry);
  assert.equal(links.publicUrl, PUBLIC_URL);
  assert.equal(links.appUrl, 'pongle://club');
  for (const link of Object.values(links)) {
    assert.equal(link.includes('evil.example'), false);
    assert.equal(link.includes('script'), false);
    assert.equal(link.includes('logout'), false);
  }
});

test('public links work without a coupon and preserve only the campaign', () => {
  const links = buildPromotionLinks({campaign: 'launch'});
  assert.equal(links.publicUrl, `${PUBLIC_URL}?campaign=launch`);
  assert.equal(links.appUrl, 'pongle://club?campaign=launch');
  assert.equal(new URL(links.playStoreUrl).hash, '');
  const referrer = new URLSearchParams(new URL(links.playStoreUrl).searchParams.get('referrer'));
  assert.equal(referrer.get('utm_campaign'), 'launch');
  assert.equal(referrer.has('campaign'), false);
});

test('HTML metadata stays public and code rendering/copying has no unsafe sinks or automatic actions', async () => {
  const html = await readFile(new URL('../club/index.html', import.meta.url), 'utf8');
  const script = await readFile(new URL('../club/page.mjs', import.meta.url), 'utf8');
  assert.match(html, /<meta name="referrer" content="no-referrer">/);
  assert.match(html, /<link rel="canonical" href="https:\/\/link\.readytoheart\.com\/club\/">/);
  assert.match(html, /<meta property="og:url" content="https:\/\/link\.readytoheart\.com\/club\/">/);
  assert.equal(html.includes('#code='), false);
  assert.equal(/innerHTML|outerHTML|document\.write|clipboard\.read|setTimeout|fetch\(/.test(script), false);
  assert.match(script, /\.textContent = entry\.code/);
  assert.match(script, /addEventListener\('click', async/);
});
