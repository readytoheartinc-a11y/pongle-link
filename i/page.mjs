import {buildInviteLinks, parseInviteLocation} from './links.mjs';

const entry = parseInviteLocation(window.location.href);
const links = buildInviteLinks(entry);
const byId = (id) => document.getElementById(id);
const status = byId('status');
const openApp = byId('open-app');
const isAndroid = /android/i.test(navigator.userAgent);

byId('app-store').href = links.appStoreUrl;
byId('play-store').href = links.playStoreUrl;
byId('invite-code').textContent = entry.code || '--------';
byId('copy-code').disabled = !entry.code;
byId('invalid-code').hidden = !!entry.code;

// An explicit Android intent targets this app's existing HTTPS invite handler.
// Other platforms can copy the code and enter it in the app without a redirect loop.
openApp.hidden = !isAndroid || !links.androidAppUrl;
if (isAndroid && links.androidAppUrl) openApp.href = links.androidAppUrl;
openApp.addEventListener('click', () => {
  byId('open-help').textContent = '앱이 열리지 않으면 설치하거나 업데이트한 뒤 초대코드를 입력해주세요.';
});

byId('copy-code').addEventListener('click', async () => {
  if (!entry.code) return;
  try {
    if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable');
    await navigator.clipboard.writeText(entry.code);
    status.textContent = '초대코드를 복사했어요.';
    byId('copy-code').textContent = '복사 완료';
  } catch {
    status.textContent = '자동 복사가 지원되지 않아요. 초대코드를 길게 눌러 복사해주세요.';
  }
});
