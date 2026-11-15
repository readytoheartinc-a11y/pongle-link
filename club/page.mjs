import {buildPromotionLinks, parsePromotionLocation} from './links.mjs';

const entry = parsePromotionLocation(window.location.href);
const links = buildPromotionLinks(entry);
const byId = (id) => document.getElementById(id);
const status = byId('status');

// Remove unsupported parameters, including query-string codes. Never forward them.
// Canonical and Open Graph URLs remain the static, public URL without any code.
try {
  const clean = new URL(links.publicUrl);
  window.history.replaceState(null, '', `${window.location.pathname}${clean.search}${clean.hash}`);
} catch {
  // Restricted in some embedded browsers; do not block the manual app/store links.
}

byId('open-app').href = links.appUrl;
byId('app-store').href = links.appStoreUrl;
byId('play-store').href = links.playStoreUrl;
byId('invalid-code').hidden = !entry.invalidCode;

if (entry.code) {
  byId('coupon').hidden = false;
  byId('coupon-code').textContent = entry.code;
  byId('open-app').textContent = '앱에서 쿠폰 등록하기';
  byId('install-help').textContent = '설치 후 선물 받은 이 링크를 다시 눌러주세요. 특히 iPhone에서는 설치만으로 쿠폰이 전달되지 않아요. 내정보 → 쿠폰 등록에서 코드를 직접 입력해도 돼요.';
}

byId('open-app').addEventListener('click', () => {
  // Explicit user action only. No timed redirect, reward grant, or auto-redemption.
  byId('open-help').textContent = '앱이 열리지 않았나요? 퐁글을 설치하거나 업데이트한 뒤 이 링크를 다시 눌러주세요.';
});

byId('copy-code').addEventListener('click', async () => {
  if (!entry.code) return;
  try {
    // Copy only after a click; never read the user's clipboard.
    if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable');
    await navigator.clipboard.writeText(entry.code);
    status.textContent = '쿠폰 코드를 복사했어요.';
    byId('copy-code').textContent = '복사 완료';
  } catch {
    // Clipboard may be disabled in embedded browsers. Leave the selectable code visible.
    status.textContent = '자동 복사가 지원되지 않아요. 위 쿠폰 코드를 길게 눌러 복사해주세요.';
  }
});
