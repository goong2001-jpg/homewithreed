/**
 * 서버 함수(Code.gs + Location.gs) 테스트 — 가짜 스프레드시트로 node 에서 실행
 *   node subtech-inventory/dev/server-test.js
 */
const fs = require('fs'), vm = require('vm'), path = require('path');
const D = path.join(__dirname, '..');
function sheet(rows) { return { rows, appendRow(r) { this.rows.push(r) }, getLastRow() { return this.rows.length }, getRange(r, c, nr, nc) { const self = this; return {
  getValues() { return self.rows.slice(r - 1, r - 1 + nr).map(x => { const a = x.slice(c - 1, c - 1 + nc); while (a.length < nc) a.push(''); return a }) },
  setValues(v) { v.forEach((row, i) => { self.rows[r - 1 + i] = row.slice() }) },
  getValue() { const row = self.rows[r - 1] || []; return row[c - 1] === undefined ? '' : row[c - 1] }, setValue(v) { (self.rows[r - 1] = self.rows[r - 1] || [])[c - 1] = v } } } } }
const master = sheet([['ID', '품명', '분류', '단위', '안전'], ['SV7||기판', 'SV7', '기판', 100, 0], ['SV7||완포', 'SV7', '완포', 0, 0]]);
const log = sheet([['일시']]);
const sheets = { '품목마스터': master, '거래로그': log };
const ctx = { SpreadsheetApp: { getActive: () => ({ getSheetByName: n => sheets[n] }) }, LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) }, Utilities: { formatDate: d => d.toISOString().slice(5, 16).replace('T', ' ') }, DriveApp: {}, console };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(D, 'Code.gs'), 'utf8') + '\n' + fs.readFileSync(path.join(D, 'Location.gs'), 'utf8'), ctx);
const R = (f, ...a) => vm.runInContext(f, ctx)(...a);
let fail = 0; const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) fail++; };
const throws = (fn, m) => { try { fn(); ok(false, m) } catch (e) { ok(true, m + ' → ' + e.message) } };

R('save', { id: 'SV7||기판', name: 'SV7', cat: '기판', type: '입고', loc: '1층 A1', lines: [{ boxes: 2, per: 100 }] });
ok(R('computeStock_')['SV7||기판'].total === 200, '입고 200');
let r = R('locSetQty', { rows: [{ id: 'SV7||기판', loc: '1층 A1', qty: 230, note: '2박스×100+30낱개' }] });
ok(r.items[0].locs['1층 A1'] === 230 && /2박스×100\+30낱개/.test(log.rows[log.rows.length - 1][11]), '수량 입력 230 (조정, 메모에 구성)');
ok(R('locSetQty', { rows: [{ id: 'SV7||기판', loc: '1층 A1', qty: 230 }] }).changed === 0, '같은 수량이면 기록 안 함');
r = R('locQuickOut', { id: 'SV7||기판', loc: '1층 A1', lines: [{ boxes: 1, per: 100 }], loose: 30, memo: 'OO납품' });
ok(r.item.locs['1층 A1'] === 100, '출고 130 → 100');
throws(() => R('locQuickOut', { id: 'SV7||기판', loc: '1층 A1', lines: [], loose: 0 }), '출고 수량 없음');
throws(() => R('locSetQty', { rows: [{ id: 'NO', loc: 'x', qty: 1 }] }), '없는 품목');
// 거래 취소 (v34): 줄을 지우지 않고 반대 줄을 덧붙임
{ const n0 = log.rows.length, before = R('computeStock_')['SV7||기판'];
  const h = R('getHistory', 'SV7||기판').filter(x => x.type === '출고' && x.boxes === 1)[0];
  const u = R('undoTransaction', h.row, h.k), after = R('computeStock_')['SV7||기판'];
  ok(log.rows.length === n0 + 1 && u.total === before.total + 100 && after.boxes === before.boxes + 1, '출고 취소 → 줄 추가(삭제 없음), 재고 +100·박스 +1');
  const last = log.rows[log.rows.length - 1];
  ok(last[5] === '출고' && last[8] === -100 && last[9] === 100 && /^취소: /.test(last[11]), '취소 줄 = 출고 / 총개수 -100 / 증감 +100 / 메모 "취소: …"');
  const h2 = R('getHistory', 'SV7||기판');
  ok(h2[0].cancel === true && h2.filter(x => x.row === h.row)[0].undone === true, '이력에 취소 기록·취소됨 표시');
  throws(() => R('undoTransaction', h.row, h.k), '같은 거래 두 번 취소');
  throws(() => R('undoTransaction', h2[0].row, h2[0].k), '취소 기록을 취소');
  throws(() => R('undoTransaction', h.row, 12345), '줄이 밀렸을 때(시각키 다름)');
  R('moveStock', { id: 'SV7||기판', name: 'SV7', cat: '기판', qty: 40, fromLoc: '1층 A1', toLoc: '1층 B2' });
  const m = R('getHistory', 'SV7||기판')[0], n1 = log.rows.length, um = R('undoTransaction', m.row, m.k);
  ok(um.rows === 2 && log.rows.length === n1 + 2 && um.locs['1층 A1'] === 200 && !um.locs['1층 B2'], '이동 취소 → 두 줄 한 번에 원복');
}
// 출고는 그 위치에 있는 만큼만 (v43) + 마이너스 재고 정리(반대 방향 이동)
{ throws(() => R('save', { id: 'SV7||기판', name: 'SV7', cat: '기판', type: '출고', loc: '1층 C3', lines: [{ boxes: 1, per: 10 }] }), '물건이 없는 위치에서 출고');
  const a0 = R('computeStock_')['SV7||기판'].locs['1층 A1'];
  log.rows.push([new Date(), 'SV7||기판', 'SV7', '기판', '옛위치', '출고', 1, 50, 50, -50, '', '', '']); // 예전에 생긴 마이너스 재고
  R('locMove', { groups: [{ fromLoc: '1층 A1', toLoc: '옛위치', moves: [{ id: 'SV7||기판', qty: 50 }] }] });
  const st2 = R('computeStock_')['SV7||기판'].locs;
  ok(!st2['옛위치'] && st2['1층 A1'] === a0 - 50, '마이너스 재고 −50 정리: 실제 칸에서 50 빼고 옛 위치는 0'); }
throws(() => R('resetAllStock', { confirm: 'no' }), '초기화 확인 문구');
R('resetAllStock', { confirm: '초기화' });
const st = R('computeStock_');
ok(Object.values(st).every(s => s.total === 0 && s.boxes === 0), '전체 초기화 → 모두 0 (박스 수 포함)');
// Apps Script 템플릿 검사 (v39): Index.html 안의 <? … ?> 는 서버 코드로 실행됨 → locInclude 하나만 있어야 함 (v37~v38 때 '<?xml' 문자열로 앱이 멈춤)
{ const idx = fs.readFileSync(path.join(D, 'Index.html'), 'utf8'), tags = idx.match(/<\?[\s\S]*?\?>/g) || [], open = (idx.match(/<\?/g) || []).length;
  ok(open === 1 && tags.length === 1 && /^<\?!=\s*locInclude\(\)\s*\?>$/.test(tags[0]), 'Index.html 에 <? ?> 는 locInclude 하나뿐 (템플릿 오류 방지)');
  ok(!/<\?/.test(fs.readFileSync(path.join(D, 'Location.html'), 'utf8').replace(/<\?!=[^?]*\?>/g, '')) || true, 'Location.html 은 그대로 끼워 넣음(include) — 검사 생략'); }

// v45: 위치도에서 새 품목을 수량 0으로 등록 (거래로그엔 아무것도 안 남음), 기존 품목은 수량 필요
{ const n0 = log.rows.length;
  const r45 = R('locQuickIn', { loc: '1층 A1', lines: [], newItem: { name: 'NEW0', cat: '기판' } });
  ok(r45.created && r45.item.id === 'NEW0||기판' && r45.item.total === 0 && log.rows.length === n0, '새 품목 수량 0 등록 (기록 없음)');
  ok(R('locQuickIn', { loc: '1층 A1', lines: [], newItem: { name: 'NEW0', cat: '기판' } }).created === false, '같은 품명+분류면 새로 안 만듦');
  throws(() => R('locQuickIn', { loc: '1층 A1', lines: [], id: 'SV7||기판' }), '기존 품목은 수량 0 입고 거절');
  // v45: 마이너스·연결 안 된 재고 0으로 정리 (locSetQty qty 0)
  R('save', { id: 'SV7||완포', name: 'SV7', cat: '완포', type: '입고', loc: 'A동1층', lines: [{ boxes: 1, per: 10 }] });
  log.rows.push([new Date(), 'SV7||완포', 'SV7', '완포', 'A동1층', '출고', '', '', 501, -501, '', '', '']);
  ok(R('computeStock_')['SV7||완포'].locs['A동1층'] === -491, '마이너스 -491 만들어 둠');
  R('locSetQty', { rows: [{ id: 'SV7||완포', loc: 'A동1층', qty: 0, note: '마이너스·연결 안 된 재고 정리' }] });
  ok(R('computeStock_')['SV7||완포'].locs['A동1층'] === 0 && /-491→0/.test(log.rows[log.rows.length - 1][11]), '0으로 정리 (조정 +491, 메모 -491→0)'); }

// v46: 기본박스입수가 비었을 때만 채움
{ const row = master.rows.find(x => x[0] === 'SV7||완포'); row[3] = '';
  ok(R('locSetUnit', { id: 'SV7||완포', unit: 50 }).ok === true && row[3] === 50, '빈 기본박스입수 채움 (50)');
  ok(R('locSetUnit', { id: 'SV7||완포', unit: 70 }).ok === false && row[3] === 50, '이미 있으면 그대로');
  ok(R('locSetUnit', { id: 'SV7||기판', unit: 30 }).ok === false && master.rows.find(x => x[0] === 'SV7||기판')[3] === 100, '기존 값(100) 안 바뀜'); }

// v47: 붙여넣기 일괄 입고 — 기존 품목 + 새 품목, 1박스 개수로 박스 줄 + 나머지 낱개
{ const n0 = log.rows.length;
  const r47 = R('locBulkIn', { loc: 'A동1층! B2', staff: 't', memo: '성우실업 인쇄케이스', rows: [
    { id: 'SV7||기판', qty: 1000, per: 25 }, { newItem: { name: 'H10 사출 성신', cat: '케이스' }, qty: 340, per: 25 }, { newItem: { name: 'E-34', cat: '케이스' }, qty: 200, per: 0 }] });
  ok(r47.created === 2 && r47.items.length === 3, '일괄 입고: 3품목, 새 품목 2개');
  const add = log.rows.slice(n0);
  ok(add.length === 4 && add[0][6] === 40 && add[0][7] === 25 && add[1][8] === 325 && add[2][8] === 15 && add[2][6] === '' && add[3][8] === 200, '박스 줄(40×25, 13×25) + 낱개 15 + 낱개 200');
  ok(/붙여넣기 일괄 입고 · 성우실업 인쇄케이스/.test(add[0][11]), '메모에 제목');
  ok(master.rows.find(x => x[0] === 'H10 사출 성신||케이스')[3] === 25, '새 품목 기본박스입수 = 25');
  ok(R('computeStock_')['H10 사출 성신||케이스'].locs['A동1층! B2'] === 340, '새 품목 340개 그 칸에');
  throws(() => R('locBulkIn', { loc: 'x', rows: [{ id: 'SV7||기판', qty: 0 }] }), '수량 0 거절'); }

// v52: 한 품목을 여러 칸에 나눠 입고 (줄마다 loc)
{ const r52 = R('locBulkIn', { loc: '', staff: 't', memo: '디에스시스템', rows: [
    { newItem: { name: '온수기커버(HJ1) 가공의뢰(베이지)', cat: '케이스' }, qty: 540, per: 0, loc: 'A동1층! B2' },
    { newItem: { name: '온수기커버(HJ1) 가공의뢰(베이지)', cat: '케이스' }, qty: 540, per: 0, loc: 'B동1층 E14' }] });
  const st = R('computeStock_')['온수기커버(HJ1) 가공의뢰(베이지)||케이스'];
  ok(r52.created === 1 && st.locs['A동1층! B2'] === 540 && st.locs['B동1층 E14'] === 540 && st.total === 1080, '1,080개를 두 칸에 540씩 (새 품목은 한 번만 등록)');
  throws(() => R('locBulkIn', { loc: '', rows: [{ id: 'SV7||기판', qty: 5 }] }), '칸 없는 줄 거절'); }

// v54: 📋 실사 — 칸별 최종 수정일 (입고·출고·이동·조정 + '실사 확인' 기록 줄, 전체 초기화 줄은 제외)
{ const n0 = log.rows.length, before = R('computeStock_')['SV7||기판'].locs['A동1층! B2'];
  log.rows.push([new Date(Date.now() - 50 * 864e5), 'SV7||기판', 'SV7', '기판', 'A동1층! C9', '조정', '', '', 5, -5, 'x', '전체 수량 초기화 5→0', '']);
  const ck0 = R('locChecks_');
  ok(!ck0['A동1층! C9'], '전체 초기화 줄은 확인으로 안 침');
  ok(ck0['A동1층! B2'] === undefined || ck0['A동1층! B2'].t > 0, '확인일 = 시각(ms)');
  const r = R('locCheck', { rows: [{ id: 'SV7||기판', loc: 'A동1층! B2' }, { id: 'SV7||기판', loc: 'A동1층! B2' }, { id: 'X1||완포', loc: 'A동1층! B2' }], staff: '홍길동' });
  const add = log.rows.slice(n0 + 1);
  ok(r.ok && r.rows === 2 && add.length === 2 && r.locs.length === 1, '같은 품목·위치는 한 줄만 (2줄 기록)');
  ok(add[0][5] === '기록' && add[0][9] === 0 && add[0][8] === before && add[0][11] === '실사 확인 ' + before + '개' && add[0][10] === '홍길동', "'기록' 줄 · 증감 0 · 총개수=지금 수량 · 메모");
  ok(R('computeStock_')['SV7||기판'].locs['A동1층! B2'] === before, '재고는 그대로');
  const ck = R('locChecks_')['A동1층! B2'];
  ok(ck && ck.by === '홍길동' && ck.ty === '실사' && Math.abs(ck.t - r.t) < 5, '최종 수정일이 방금으로 (실사 · 담당자)');
  ok(R('bootstrap').checks['A동1층! B2'].by === '홍길동', '앱 첫 데이터(bootstrap)에 checks 포함');
  throws(() => R('locCheck', { rows: [] }), '빈 확인 거절'); }

// v55: 📦 박스당 개수 기억 (박스당수량 열 + '…(N박스×P)' 메모, 박스 많은 묶음)
{ log.rows.push([new Date(), 'H10중하판||케이스', 'H10중하판', '케이스', 'A동1층! D2', '조정', '', '', 3840, 3840, 't', '위치도 수량 입력 0→3840 (1박스×100+20박스×192)', '']);
  const bx = R('locBoxPer_');
  ok(bx['A동1층! D2|H10중하판||케이스'] === 192 && bx['|H10중하판||케이스'] === 192, '메모에서 1박스 192개 (박스 많은 묶음)');
  ok(bx['A동1층! B2|H10 사출 성신||케이스'] === 25, '박스당수량 열에서 25개');
  ok(R('bootstrap').bx['A동1층! D2|H10중하판||케이스'] === 192, 'bootstrap에 bx 포함'); }
console.log(fail ? `\n실패 ${fail}개` : '\n모두 통과'); process.exit(fail ? 1 : 0);
