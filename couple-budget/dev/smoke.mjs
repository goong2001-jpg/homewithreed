#!/usr/bin/env node
// 배포용 빌드(build/)를 실제 브라우저로 열어 기본 흐름이 도는지 본다.
//
//   npm run build && node dev/smoke.mjs            (couple-budget 폴더에서)
//   node dev/smoke.mjs --require                    playwright 가 없으면 실패로 친다
//
// 서버는 배포와 같은 경로(/homewithreed/couple-budget/)로 띄운다 — homepage 값이 틀리면 여기서 잡힌다.
// playwright 가 없으면 건너뛴다 (설치: npm i --no-save playwright && npx playwright install chromium)

import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const APP = join(dirname(fileURLToPath(import.meta.url)), '..');
const BUILD = join(APP, 'build');
const BASE = '/homewithreed/couple-budget/';
const MUST = process.argv.includes('--require');

function loadPlaywright() {
  const places = [
    APP, process.cwd(),
    ...(process.env.NODE_PATH ?? '').split(':').filter(Boolean),
    '/opt/node22/lib/node_modules', '/usr/local/lib/node_modules', '/usr/lib/node_modules',
  ];
  for (const p of places) {
    try { return createRequire(join(p, 'noop.js'))('playwright'); } catch {}
  }
  return null;
}

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon',
};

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

const results = [];
const check = (name, ok, extra = '') => {
  results.push(ok);
  console.log(`${ok ? '  ✅' : '  ❌'} ${name}${extra ? `  (${extra})` : ''}`);
};

async function main() {
  if (!existsSync(join(BUILD, 'index.html'))) {
    console.error('build/ 가 없습니다. 먼저 npm run build 를 돌려주세요.');
    process.exit(1);
  }
  const pw = loadPlaywright();
  if (!pw) {
    console.log('  ⏭  playwright 가 없어 브라우저 점검을 건너뜁니다.');
    process.exit(MUST ? 1 : 0);
  }

  const server = await serve();
  const url = `http://127.0.0.1:${server.address().port}${BASE}`;
  const browser = await pw.chromium.launch(
    process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {},
  );
  const errors = [];
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    page.on('pageerror', e => errors.push(`pageerror: ${e.message}`));
    page.on('console', m => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
    const text = () => page.textContent('body');

    await page.goto(url, { waitUntil: 'networkidle' });
    check('첫 화면이 뜬다 (수입 입력 안내)', /이 달 수입을 먼저 입력해주세요/.test(await text()));

    const tabs = await page.$$eval('nav button', bs => bs.map(b => b.textContent.replace(/\s+/g, '')));
    const want = ['저금통', '입력', '내역', '경조사', '설정'];
    check('탭 5개', tabs.length === 5 && want.every((w, i) => tabs[i]?.endsWith(w)), tabs.join(','));

    for (const t of want) {
      await page.getByRole('button', { name: new RegExp(`${t}$`) }).last().click();
      await page.waitForTimeout(250);
    }
    check('탭을 모두 돌아도 오류가 없다', errors.length === 0, errors[0] ?? '');

    // TOP5 는 내역 탭 안에 있다 (v17)
    await page.getByRole('button', { name: /내역$/ }).last().click();
    await page.getByRole('button', { name: '큰 지출 TOP5' }).click();
    await page.waitForTimeout(200);
    const lit = await page.$eval('nav button[aria-current="page"]', b => b.textContent);
    check('내역 탭 안에서 TOP5 로 넘어간다', /내역$/.test(lit) && /이달의 지출 내역이 없습니다/.test(await text()), lit);

    // 수입 → 하루 금액이 달력 일수로 나뉘어 나오는지
    await page.getByRole('button', { name: /저금통$/ }).click();
    await page.getByRole('button', { name: '수입 입력하러 가기' }).click();
    await page.fill('#income-amount', '3100000');
    await page.getByRole('button', { name: /더하기$/ }).click();
    await page.waitForTimeout(300);
    const expectDaily = await page.evaluate(() => {
      const n = new Date();
      const days = new Date(n.getFullYear(), n.getMonth() + 1, 0).getDate();
      return `${Math.floor(3100000 / days).toLocaleString('ko-KR')}원`;
    });
    check('수입을 넣으면 하루 금액이 나온다', (await text()).includes(expectDaily), expectDaily);

    // 지출 → 누적 지출에 반영
    await page.getByRole('button', { name: /입력$/ }).last().click();
    await page.fill('#amount', '12000');
    await page.getByRole('button', { name: /저장$/ }).click();
    await page.waitForTimeout(300);
    check('지출이 이달 누적 지출에 반영된다', /이달 누적 지출[\s\S]{0,40}12,000원/.test(await text()));
    check('저장하면 한 줄로 알려준다', /식비 1\.2만원 저장했어요/.test(await text()));

    // 저장 후 하나 더 — 화면에 남아 다음 건을 적는다. 날짜는 '어제'로
    await page.getByRole('button', { name: '오늘 쓴 돈 입력' }).click();
    await page.fill('#amount', '3000');
    await page.getByRole('button', { name: '어제', exact: true }).click();
    await page.getByRole('button', { name: '저장 후 하나 더' }).click();
    await page.waitForTimeout(250);
    const still = await page.inputValue('#amount');
    check('저장 후 하나 더: 입력 화면에 남고 금액칸이 비워진다',
      still === '' && /이 화면에서 1건 저장했어요/.test(await text()));
    const yesterday = await page.evaluate(() => {
      const n = new Date(); const d = new Date(n.getFullYear(), n.getMonth(), n.getDate() - 1);
      const p = x => String(x).padStart(2, '0');
      const key = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
      const rows = JSON.parse(localStorage.getItem('couple_budget_expenses') || '[]');
      return rows.some(r => r.amount === 3000 && r.date === key);
    });
    check("'어제' 를 누르면 어제 날짜로 저장된다", yesterday);

    // 이 폰 주인 — 다른 사람을 고르면 기억하겠냐고 묻고, 다음 입력부터 그 사람이 기본
    await page.getByRole('button', { name: '와이프', exact: true }).click();
    await page.getByRole('button', { name: /이 폰은 늘 와이프/ }).click();
    await page.getByRole('button', { name: /저금통$/ }).click();
    await page.getByRole('button', { name: /입력$/ }).last().click();
    await page.fill('#amount', '1000');
    await page.getByRole('button', { name: /저장$/ }).click();
    await page.waitForTimeout(250);
    const owner = await page.evaluate(() => {
      const rows = JSON.parse(localStorage.getItem('couple_budget_expenses') || '[]');
      const dev = JSON.parse(localStorage.getItem('couple_budget_device') || '{}');
      return { person: rows.find(r => r.amount === 1000)?.personId, owner: dev.ownerId };
    });
    check('이 폰 주인을 기억하고 다음 입력의 기본 사람이 된다',
      owner.person === 'p2' && owner.owner === 'p2', JSON.stringify(owner));

    await page.reload({ waitUntil: 'networkidle' });
    const stored = await page.evaluate(() =>
      JSON.parse(localStorage.getItem('couple_budget_expenses') || '[]').length);
    check('새로고침해도 기록이 남는다 (localStorage)', stored === 3, `${stored}건`);

    // 오프라인 — 서비스워커가 저장해 둔 화면으로 앱이 열린다
    const swReady = await page.evaluate(async () => {
      if (!('serviceWorker' in navigator)) return false;
      const reg = await Promise.race([
        navigator.serviceWorker.ready, new Promise(r => setTimeout(() => r(null), 8000)),
      ]);
      return !!reg && !!navigator.serviceWorker.controller;
    });
    check('서비스워커가 이 앱 폴더에만 걸린다', swReady);
    await page.reload({ waitUntil: 'networkidle' });       // 번들이 저장되도록 한 번 더
    await page.context().setOffline(true);
    let offlineOk = false;
    try {
      await page.reload({ waitUntil: 'load', timeout: 15000 });
      await page.waitForSelector('nav button', { timeout: 8000 });
      offlineOk = /지금 여유돈/.test(await text());
    } catch {}
    await page.context().setOffline(false);
    check('신호가 없어도 앱이 열리고 기록이 보인다', offlineOk);
    errors.length = 0;       // 오프라인 동안 실패한 요청(version.json 등)은 오류로 치지 않는다
    await page.reload({ waitUntil: 'networkidle' });

    await page.getByRole('button', { name: /경조사$/ }).last().click();
    await page.waitForTimeout(250);
    check('경조사 탭이 열린다', /받은 돈 적기/.test(await text()));

    // 입력 탭에서 경조사를 적으면 경조사 장부에 쌓이고, 저금통 지출은 그대로다 (v18)
    await page.getByRole('button', { name: /입력$/ }).last().click();
    await page.getByRole('button', { name: '경조사', exact: true }).first().click();
    await page.fill('#gift-amount', '50000');
    await page.fill('#gift-who', '김철수 결혼');
    await page.getByRole('button', { name: /기록하기$/ }).click();
    await page.waitForTimeout(300);
    const gift = await page.evaluate(() => ({
      gifts: JSON.parse(localStorage.getItem('couple_budget_gifts') || '[]').length,
      expenses: JSON.parse(localStorage.getItem('couple_budget_expenses') || '[]').length,
    }));
    check('입력 탭의 경조사가 경조사 장부에 저절로 쌓인다 (지출 기록은 따로 안 생긴다)',
      gift.gifts === 1 && gift.expenses === 3 && /김철수 결혼/.test(await text()), JSON.stringify(gift));

    // 낸 경조사비는 쓴 돈이다 (v19) — 저금통 누적 지출에 들어가고, 내역에서 누르면 경조사 기록이 열린다
    await page.getByRole('button', { name: /저금통$/ }).click();
    await page.waitForTimeout(250);
    check('낸 경조사비가 이달 누적 지출에 들어간다 (12,000+3,000+1,000+50,000)',
      /이달 누적 지출[\s\S]{0,40}66,000원/.test(await text()));
    await page.getByRole('button', { name: /내역$/ }).last().click();
    await page.getByRole('button', { name: /축의금 · 김철수 결혼 수정/ }).click();
    await page.waitForTimeout(250);
    check('내역의 경조사 줄을 누르면 경조사 수정 화면이 열린다', /경조사 수정/.test(await text()));

    // 카드 문자 붙여넣기 — 칸만 채우고 저장은 하지 않는다 (v21)
    await page.getByRole('button', { name: /입력$/ }).last().click();
    await page.getByRole('button', { name: /붙여넣어서 채우기/ }).click();
    await page.fill('#paste-sms', '[토스뱅크] 체크카드 국내 결제\n홍*동님의 예시카드 카드\n15,030원 결제 | 크린토피아 서울역점\n잔액 144,816원');
    await page.getByRole('button', { name: '채우기', exact: true }).click();
    await page.waitForTimeout(250);
    const pasted = {
      amount: await page.inputValue('#amount'),
      content: await page.inputValue('#content'),
      stored: await page.evaluate(() => JSON.parse(localStorage.getItem('couple_budget_expenses') || '[]').length),
    };
    check('카드 문자를 붙여넣으면 금액·가게가 채워진다 (저장은 아직 안 됨)',
      pasted.amount === '15,030' && pasted.content === '크린토피아 서울역점' && pasted.stored === 3,
      JSON.stringify(pasted));

    // 카드 문자 여러 건 한 번에 (v25) — 목록으로 보여주고, 체크한 것만 한 번에 저장
    const md = await page.evaluate(() => { const n = new Date(); return `${n.getMonth() + 1}/${n.getDate()}`; });
    const sms = (amount, shop, time) =>
      `금액 ${amount}원\n카드 가나1*2*\n손님명 홍*동\n거래종류 신용\n거래구분 일시불\n사용처 ${shop}\n거래시간 ${md} ${time}\n누적금액 78,506원`;
    const two = `${sms('7,500', '꽈백최선생역앞점', '19:41')}\n\n${sms('2,400', '지에스더프레시(GS', '12:25')}`;
    await page.fill('#paste-sms', two);
    await page.getByRole('button', { name: '채우기', exact: true }).click();
    await page.waitForTimeout(250);
    const boxes = page.getByRole('checkbox');
    check('여러 건을 붙여넣으면 목록으로 보여주고 모두 체크돼 있다',
      /문자 2건을 찾았어요/.test(await text()) && (await boxes.count()) === 2
        && await boxes.nth(0).isChecked() && await boxes.nth(1).isChecked());
    const cats = await page.$$eval('select[aria-label$="카테고리"]', ss => ss.map(s => s.value));
    check('가게 이름으로 카테고리를 짐작한다', cats.join(',') === '식비,식비', cats.join(','));
    await page.getByRole('button', { name: /2건 저장 · 합계 9,900원/ }).click();
    await page.waitForTimeout(300);
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('couple_budget_expenses') || '[]')
      .filter(e => !e.deleted).map(e => `${e.amount}|${e.content}|${e.category}`));
    check('한 번에 두 건이 저장된다 (붙여넣은 한 건 채우기는 저장 안 된 채)',
      saved.length === 5 && saved.includes('7500|꽈백최선생역앞점|식비') && saved.includes('2400|지에스더프레시(GS|식비'),
      `${saved.length}건`);
    check('저장 뒤 한 줄로 알려준다', /2건 저장했어요 · 합계 9,900원/.test(await text()));

    await page.getByRole('button', { name: /입력$/ }).last().click();
    await page.getByRole('button', { name: /붙여넣어서 채우기/ }).click();
    // 이번엔 빈 줄 없이 붙여넣는다 — '금액' 줄마다 나뉘어야 한다
    await page.fill('#paste-sms', two.replace('\n\n', '\n'));
    await page.getByRole('button', { name: '채우기', exact: true }).click();
    await page.waitForTimeout(250);
    check('빈 줄 없이 붙여넣어도 두 건으로 나뉜다', /문자 2건을 찾았어요/.test(await text()));
    check('같은 문자를 또 붙여넣으면 이미 적은 것으로 체크가 꺼진다',
      (await page.getByText('이미 적은 것 같아요', { exact: false }).count()) === 2
        && !(await boxes.nth(0).isChecked()) && !(await boxes.nth(1).isChecked())
        && await page.getByRole('button', { name: '저장할 것을 골라주세요' }).isDisabled());
    check('지난 기록에서 배워서 "지난번처럼" 골랐다고 알려준다',
      (await page.getByText('지난번처럼 골랐어요').count()) === 2);
    check('줄마다 날짜·카테고리·쓴 사람을 고를 수 있다',
      (await page.locator('input[type="date"][aria-label$="날짜"]').count()) === 2
        && (await page.locator('select[aria-label$="쓴 사람"]').count()) === 2);
    const people = await page.$$eval('select[aria-label$="쓴 사람"] option', os => [...new Set(os.map(o => o.textContent))]);
    check("쓴 사람에 '가족 공통'이 있다 (하율·호윤 같은 기존 사람은 그대로)", people.includes('가족 공통'), people.join(','));
    // 목록 버리기는 두 번 눌러야 한다
    await page.getByRole('button', { name: '다시 붙여넣기' }).click();
    check('다시 붙여넣기는 한 번 더 묻는다', /목록을 지울까요/.test(await text()));
    await page.getByRole('button', { name: /목록을 지울까요/ }).click();

    // 체크 안 한 줄은 말없이 버리지 않는다 (v26)
    await page.fill('#paste-sms', `${sms('11,000', '동네분식', '13:00')}\n${sms('4,200', '역앞약국', '15:30')}`);
    await page.getByRole('button', { name: '채우기', exact: true }).click();
    await page.waitForTimeout(250);
    await page.getByRole('checkbox').nth(1).uncheck();
    await page.locator('select[aria-label="동네분식 쓴 사람"]').selectOption({ label: '가족 공통' });
    await page.getByRole('button', { name: /1건 저장 · 합계 11,000원/ }).click();
    check('체크 안 한 줄이 있으면 저장하지 않고 넘어갈지 묻는다',
      /체크 안 한 1건은 저장하지 않고 넘어갈까요/.test(await text()) && /역앞약국 4,200원/.test(await text()));
    await page.getByRole('button', { name: '돌아가서 고르기' }).click();
    check('돌아가서 고르기를 누르면 목록이 그대로 남는다',
      /문자 2건을 찾았어요/.test(await text()) && (await page.getByRole('checkbox').count()) === 2);
    await page.getByRole('button', { name: /1건 저장 · 합계 11,000원/ }).click();
    await page.getByRole('button', { name: '1건만 저장하고 넘어가기' }).click();
    await page.waitForTimeout(300);
    const after = await page.evaluate(() => JSON.parse(localStorage.getItem('couple_budget_expenses') || '[]')
      .filter(e => !e.deleted).map(e => `${e.amount}|${e.content}|${e.personId}`));
    check("체크한 것만, 줄에서 고른 사람('가족 공통')으로 저장된다",
      after.includes('11000|동네분식|shared') && !after.some(x => x.startsWith('4200|')), `${after.length}건`);

    // 입력칸에 브라우저의 지난 입력 목록이 뜨지 않게 (v26 — 금액칸을 덮던 문제)
    await page.getByRole('button', { name: /입력$/ }).last().click();
    check('금액칸에 지난 입력 목록을 끈다 (autocomplete=off)',
      (await page.getAttribute('#amount', 'autocomplete')) === 'off'
        && (await page.getAttribute('#content', 'autocomplete')) === 'off');

    // 살펴볼 점 — 기록이 있으면 저금통 화면에 뜬다 (v23)
    await page.getByRole('button', { name: /저금통$/ }).click();
    await page.waitForTimeout(250);
    check('저금통 화면에 살펴볼 점이 뜬다', /살펴볼 점/.test(await text()));

    const wide = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
    check('390px 폭에서 가로 스크롤이 없다', wide);

    check('전체 흐름에서 콘솔·페이지 오류가 없다', errors.length === 0, errors.join(' | '));

    const shot = join(tmpdir(), 'couple-budget-smoke.png');
    await page.screenshot({ path: shot, fullPage: true });
    console.log(`  📸 ${shot}`);
  } finally {
    await browser.close();
    server.close();
  }
  process.exit(results.every(Boolean) ? 0 : 1);
}

main().catch(e => { console.error(`  ❌ 스모크 테스트 중단: ${e.message}`); process.exit(1); });
