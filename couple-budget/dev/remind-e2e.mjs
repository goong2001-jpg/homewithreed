#!/usr/bin/env node
// '기록 없을 때 알림'(v24)을 실제 크롬으로 끝까지 확인한다.
//
//   npm run build && xvfb-run -a node dev/remind-e2e.mjs      (couple-budget 폴더에서)
//
// 왜 화면 있는 크롬(xvfb)인가: 화면 없는(headless) 크롬은 알림 권한을 주지 않아서
// 알림이 뜨는지 확인할 수 없다. 화면이 없고 xvfb 도 없으면 건너뛴다.
// 크롬이 하루 한두 번 깨우는 일(periodicsync)은 개발자 도구 명령(CDP)으로 바로 일으킨다.
// 규칙은 낮(9~21시)에만 보내므로, 브라우저 시간대를 '지금이 오후 1시쯤'인 곳으로 잡는다.

import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const APP = join(dirname(fileURLToPath(import.meta.url)), '..');
const BUILD = join(APP, 'build');
const BASE = '/homewithreed/couple-budget/';
const TAG = 'couple-budget-remind';
const MUST = process.argv.includes('--require');

function loadPlaywright() {
  const places = [APP, process.cwd(), ...(process.env.NODE_PATH ?? '').split(':').filter(Boolean),
    '/opt/node22/lib/node_modules', '/usr/local/lib/node_modules', '/usr/lib/node_modules'];
  for (const p of places) {
    try { return createRequire(join(p, 'noop.js'))('playwright'); } catch {}
  }
  return null;
}

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml' };

function serve() {
  return new Promise(resolve => {
    const server = createServer((req, res) => {
      const url = decodeURIComponent((req.url ?? '/').split('?')[0]);
      if (!url.startsWith(BASE)) { res.writeHead(404).end(); return; }
      let file = normalize(join(BUILD, url.slice(BASE.length)));
      if (!file.startsWith(BUILD)) { res.writeHead(403).end(); return; }
      if (!existsSync(file) || statSync(file).isDirectory()) file = join(BUILD, 'index.html');
      res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' });
      res.end(readFileSync(file));
    });
    server.listen(0, '127.0.0.1', () => resolve(server));
  });
}

/** 지금이 현지 오후 1시쯤인 시간대 (Etc/GMT 는 부호가 반대다: Etc/GMT-9 = UTC+9) */
function afternoonTz() {
  const off = ((13 - new Date().getUTCHours() + 36) % 24) - 12;
  return off >= 0 ? `Etc/GMT-${off}` : `Etc/GMT+${-off}`;
}

const results = [];
const check = (name, ok, extra = '') => {
  results.push(ok);
  console.log(`${ok ? '  ✅' : '  ❌'} ${name}${extra ? `  (${extra})` : ''}`);
};

async function main() {
  if (!existsSync(join(BUILD, 'remind-rule.js'))) {
    console.error('build/ 가 없거나 옛 빌드입니다. 먼저 npm run build 를 돌려주세요.');
    process.exit(1);
  }
  const pw = loadPlaywright();
  if (!pw || (!process.env.DISPLAY && process.platform === 'linux')) {
    console.log(`  ⏭  ${pw ? '화면(DISPLAY)이 없어' : 'playwright 가 없어'} 알림 점검을 건너뜁니다 (xvfb-run -a 로 돌리면 됨).`);
    process.exit(MUST ? 1 : 0);
  }

  const server = await serve();
  const origin = `http://127.0.0.1:${server.address().port}`;
  const url = origin + BASE;
  const browser = await pw.chromium.launch({
    headless: false,
    env: { ...process.env, TZ: afternoonTz() },
    ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}),
  });
  const errors = [];
  try {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await ctx.newPage();
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    const cdp = await ctx.newCDPSession(page);
    const { targetInfo } = await cdp.send('Target.getTargetInfo');
    const grant = permissions => cdp.send('Browser.grantPermissions',
      { origin, browserContextId: targetInfo.browserContextId, permissions });
    const text = () => page.textContent('body');
    const sw = (fn, arg) => page.evaluate(fn, arg);

    await page.goto(url, { waitUntil: 'networkidle' });
    await sw(() => navigator.serviceWorker.ready);
    // 서비스워커가 페이지를 붙잡을 때까지 한 번 새로고침 (실제 폰에서도 두 번째 열 때부터)
    await page.reload({ waitUntil: 'networkidle' });
    const hour = await sw(() => new Date().getHours());
    console.log(`  · 브라우저 현지 시각 ${hour}시 (${afternoonTz()})`);

    // 회귀: 규칙 파일을 읽게 했어도 오프라인용 저장은 그대로 된다
    await page.waitForTimeout(1500);
    const keys = await sw(() => caches.keys());
    check('오프라인 열기용 저장이 그대로 된다 (서비스워커 정상 설치)', keys.some(k => k.startsWith('couple-budget-shell-')), keys.join(','));

    // 설정 → 기록 없을 때 알림
    await page.getByRole('button', { name: /설정$/ }).last().click();
    const sw1 = page.getByRole('switch', { name: '기록 없을 때 알림' });
    check('설정에 알림 스위치가 있다', await sw1.isVisible());
    check('처음엔 꺼져 있다', (await sw1.getAttribute('aria-checked')) === 'false');

    // ① 앱으로 설치하지 않은 상태 (크롬이 깨우기 권한을 안 줌) → 설치하라고 안내
    await grant(['notifications']);
    await sw1.click();
    await page.waitForTimeout(500);
    check('설치 전에는 켜지지 않고 설치 방법을 알려준다',
      (await sw1.getAttribute('aria-checked')) === 'false' && /앱으로 설치해야/.test(await text()));

    // ② 설치된 앱처럼 깨우기 권한이 생기면 켜진다
    await grant(['notifications', 'periodicBackgroundSync']);
    await sw1.click();
    await page.waitForTimeout(800);
    check('설치된 앱에서는 켜진다', (await sw1.getAttribute('aria-checked')) === 'true' && /켜져 있어요/.test(await text()));
    const tags = await sw(async () => (await (await navigator.serviceWorker.ready).periodicSync.getTags()));
    check('크롬에 주기 확인이 등록된다', tags.includes(TAG), tags.join(','));

    // 서비스워커 깨우기 (크롬이 하루 한두 번 하는 일)
    await cdp.send('ServiceWorker.enable');
    const regs = await new Promise(res => cdp.on('ServiceWorker.workerRegistrationUpdated', e => res(e.registrations)));
    const regId = regs.find(r => !r.isDeleted && r.scopeURL === url)?.registrationId;
    const wake = async () => {
      await cdp.send('ServiceWorker.dispatchPeriodicSyncEvent', { origin, registrationId: regId, tag: TAG });
      await page.waitForTimeout(800);
    };
    const shown = () => sw(async () => (await (await navigator.serviceWorker.ready).getNotifications()).map(n => n.title));
    const closeAll = () => sw(async () => (await (await navigator.serviceWorker.ready).getNotifications()).forEach(n => n.close()));
    const setState = patch => sw(async p => {
      const c = await caches.open('couple-budget-remind');
      const key = new URL('__remind/state', (await navigator.serviceWorker.ready).scope).href;
      const r = await c.match(key);
      const s = { ...(r ? await r.json() : {}), ...p };
      await c.put(key, new Response(JSON.stringify(s)));
      return s;
    }, patch);
    const clearNotified = () => sw(async () => {
      const c = await caches.open('couple-budget-remind');
      await c.delete(new URL('__remind/notified', (await navigator.serviceWorker.ready).scope).href);
    });

    // ③ 방금 켰으니 아직 조용하다
    await wake();
    check('켜자마자는 알림이 오지 않는다', (await shown()).length === 0);

    // ④ 이 폰에서 30시간 동안 기록이 없었다고 치면 → 알림
    await setState({ lastActivityAt: Date.now() - 30 * 3600e3 });
    await wake();
    const t1 = await shown();
    check('하루 넘게 기록이 없으면 알림이 뜬다', t1.length === 1 && /가계부 기록이 없어요/.test(t1[0] ?? ''), t1.join(' | '));

    // ⑤ 같은 날 또 깨워도 다시 안 온다
    await closeAll();
    await wake();
    check('같은 날에는 한 번만', (await shown()).length === 0);

    // ⑥ 이 폰에서 쓴 돈을 적으면 기준 시각이 지금으로 바뀌고 알림이 멈춘다
    await page.getByRole('button', { name: /입력$/ }).last().click();
    await page.fill('#amount', '5000');
    await page.getByRole('button', { name: /저장$/ }).click();
    await page.waitForTimeout(500);
    const st = await setState({});
    check('기록하면 이 폰 마지막 기록 시각이 지금으로', Date.now() - st.lastActivityAt < 60e3);
    await clearNotified();
    await wake();
    check('기록한 뒤에는 알림이 오지 않는다', (await shown()).length === 0);

    // ⑦ 미리 보기 버튼
    await page.getByRole('button', { name: /설정$/ }).last().click();
    await page.getByRole('button', { name: '알림 미리 보기' }).click();
    await page.waitForTimeout(500);
    check('미리 보기 알림이 뜬다', (await shown()).length === 1);
    await closeAll();

    // ⑧ 끄면 등록이 빠지고, 오래 비어도 알림이 없다
    await page.getByRole('switch', { name: '기록 없을 때 알림' }).click();
    await page.waitForTimeout(500);
    const tagsOff = await sw(async () => (await (await navigator.serviceWorker.ready).periodicSync.getTags()));
    check('끄면 주기 확인 등록이 빠진다', !tagsOff.includes(TAG) && (await sw1.getAttribute('aria-checked')) === 'false');
    await setState({ lastActivityAt: Date.now() - 30 * 3600e3 });
    await clearNotified();
    await wake();
    check('꺼져 있으면 오래 비어도 알림이 없다', (await shown()).length === 0);

    check('콘솔·페이지 오류가 없다', errors.length === 0, errors.slice(0, 2).join(' | '));
  } finally {
    await browser.close();
    server.close();
  }
  process.exit(results.every(Boolean) ? 0 : 1);
}

main().catch(e => { console.error(`  ❌ 알림 점검 중단: ${e.message}`); process.exit(1); });
