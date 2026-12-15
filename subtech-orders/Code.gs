/**
 * 써브텍 주문앱 — 서버 (Google Apps Script 웹앱)
 * 재고 스프레드시트를 같이 쓰되 "주문…" 탭만 만들고 고친다.
 *   · 품목마스터 = 읽기만   · 거래로그·위치도 등 재고앱 탭 = 절대 건드리지 않음
 * 화면(Index.html)은 api(pin, fn, arg) 하나만 부른다.
 */
var APP_VERSION = 'v25';
var DUE_MARK = '(원래 예정: ';
var SS_ID = '1ZsMIBsYPHO5bPx0tuvyx15OPq9ljmZ_vY-1C_jF4LiI';
var TZ = 'Asia/Seoul';
var T = { ORD: '주문', CUST: '주문_거래처', HIST: '주문_송장기록', SET: '주문_설정', RPT: '주문_출하기록', DEL: '주문_삭제기록', LRN: '주문_학습', SPC: '주문_특이사항' };
var OWN = [T.ORD, T.CUST, T.HIST, T.SET, T.RPT, T.DEL, T.LRN, T.SPC];
var PH = ['거래처', '최근발주', '예시', '끔', '수정일시'];   // 특이사항(v24): 최근발주 = 최근 20건의 항목 목록(JSON), 예시 = 항목별 최근 글, 끔 = 사무실이 경고를 끈 항목
var LH = ['종류', '거래처', '원래 글', '바꿀 값', '수정일시'];   // 학습: 종류 opt(옵션 단어 → item/memo) · name(품목명 → 바꿀 품목명, 거래처별)
var DH = ['삭제일시', '주문ID', '거래처', '품목', '내용'];   // 삭제기록: 내용 = 주문 줄 전체(JSON). 30일 지나면 지움
var KEEP_DAYS = 30;   // 이 앱이 쓰는 탭 (이 밖의 탭엔 쓰지 않는다)

// 주문 탭 열 (순서 바꾸지 말 것 — 뒤에 덧붙이기만)
var OH = ['주문ID', '접수일시', '상태', '출고예정', '거래처', '품목', '적요', '받는분', '전화', '전화2', '주소', '배송방법', '운송', '운임구분', '청구',
  '영업소', '보내는분', '보내는분전화', '보내는분주소', '배송메시지', '박스', '송장출력일시', '출고일', '거래명세서', '계산서', '올린사람', '원문', '품목JSON', '재고차감', '수정일시', '운송방식', '원주문', '준비완료', '준비한사람', '송장부착', '부착한사람', '품목준비', '특이사항', '특이확인', '실제박스'];
var OK_ = ['id', 'at', 'st', 'due', 'cust', 'itemsText', 'memo', 'recv', 'phone', 'phone2', 'addr', 'ship', 'carrier', 'pay', 'claim',
  'branch', 'sender', 'senderPhone', 'senderAddr', 'msg', 'box', 'printed', 'shipped', 'stmt', 'tax', 'who', 'raw', 'items', 'stock', 'upd', 'mode', 'parent', 'ready', 'readyBy', 'tagged', 'taggedBy', 'itemReady', 'spec', 'specOk', 'boxReal'];
var CH = ['거래처명', '전화', '전화2', '주소', '경동영업소', '대신영업소', '기본배송', '보내는분', '보내는분전화', '보내는분주소', '거래명세서', '계산서', '메모', '수정일시'];
var CK_ = ['name', 'phone', 'phone2', 'addr', 'kd', 'ds', 'ship', 'sender', 'senderPhone', 'senderAddr', 'stmt', 'tax', 'memo', 'upd'];
var HH = ['일자', '운송', '받는분', '품목', '박스수', '박스타입', '운임', '출처'];
var DEF_SET = [['암호', '', '비워 두면 주소만 알면 누구나 열림. 값을 넣으면 앱을 열 때 이 암호를 물어봄'],
  ['보내는분', '써브텍', '송장 보내는분 기본값'], ['보내는분전화', '02-3141-5204', ''], ['보내는분주소', '경기도 포천시 소흘읍 호국로 217-25 (A동), 3층', '']];

function doGet() {
  var t = HtmlService.createTemplateFromFile('Index');
  return t.evaluate().setTitle('써브텍 주문').addMetaTag('viewport', 'width=device-width, initial-scale=1');
}
function inc(name) { return HtmlService.createHtmlOutputFromFile(name).getContent(); }

/* ---------- 공통 ---------- */
function ss_() { return SpreadsheetApp.openById(SS_ID); }
function now_() { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm:ss'); }
function str_(v) { if (v instanceof Date) return Utilities.formatDate(v, TZ, 'yyyy-MM-dd HH:mm:ss').replace(/ 00:00:00$/, ''); return v == null ? '' : String(v); }
function sheet_(name, head) {
  if (OWN.indexOf(name) < 0) throw new Error('이 앱이 쓰는 탭이 아닙니다: ' + name);
  var ss = ss_(), sh = ss.getSheetByName(name);
  if (!sh) { sh = ss.insertSheet(name, ss.getSheets().length); sh.getRange(1, 1, 1, head.length).setValues([head]); sh.getRange(1, 1, sh.getMaxRows(), Math.max(head.length, sh.getMaxColumns())).setNumberFormat('@'); sh.setFrozenRows(1);
    if (name === T.SET) sh.getRange(2, 1, DEF_SET.length, 3).setValues(DEF_SET); }
  else if (sh.getLastColumn() < head.length) sh.getRange(1, 1, 1, head.length).setValues([head]);   // 새 열이 생겼으면 머리줄만 보충
  return sh;
}
function rows_(sh, ncol) { var n = sh.getLastRow(); return n < 2 ? [] : sh.getRange(2, 1, n - 1, ncol).getValues(); }
function lock_(fn) { var l = LockService.getScriptLock(); l.waitLock(20000); try { return fn(); } finally { l.releaseLock(); } }
function settings_() { var o = {}; rows_(sheet_(T.SET, ['항목', '값', '설명']), 2).forEach(function (r) { if (r[0]) o[str_(r[0])] = str_(r[1]); }); return o; }

/* ---------- 주문 ↔ 시트 줄 ---------- */
function itemsText_(items) { return (items || []).map(function (i) { return i.name + (i.sensor ? ' ' + i.sensor : '') + (i.qty === '' || i.qty == null ? '' : ' ' + i.qty + (i.unit || '')) + (i.note ? ' (' + i.note + ')' : ''); }).join(' / '); }
function toRow_(o) {
  return OK_.map(function (k) {
    if (k === 'itemsText') return itemsText_(o.items);
    if (k === 'items' || k === 'box') return JSON.stringify(o[k] || []);
    if (k === 'spec') return o.spec && o.spec.length ? JSON.stringify(o.spec) : '';
    if (k === 'boxReal') return o.boxReal && o.boxReal.box ? JSON.stringify(o.boxReal) : '';
    if (k === 'itemReady') return o.itemReady && Object.keys(o.itemReady).length ? JSON.stringify(o.itemReady) : '';
    if (k === 'claim') return o.claim ? 'O' : '';
    return o[k] == null ? '' : String(o[k]);
  });
}
function fromRow_(r) {
  var o = {};
  OK_.forEach(function (k, i) {
    var v = str_(r[i]);
    if (k === 'itemsText') return;
    if (k === 'items' || k === 'box') { try { o[k] = v ? JSON.parse(v) : []; } catch (e) { o[k] = []; } return; }
    if (k === 'spec') { try { o.spec = v ? JSON.parse(v) : []; } catch (e) { o.spec = []; } return; }
    if (k === 'boxReal') { try { o.boxReal = v ? JSON.parse(v) : null; } catch (e) { o.boxReal = null; } return; }
    if (k === 'itemReady') { try { o.itemReady = v ? JSON.parse(v) : {}; } catch (e) { o.itemReady = {}; } return; }
    if (k === 'claim') { o.claim = v === 'O'; return; }
    o[k] = v;
  });
  return o;
}
function allOrders_() { return rows_(sheet_(T.ORD, OH), OH.length).filter(function (r) { return r[0]; }).map(fromRow_); }
function recent_(list) {   // 화면에 보낼 주문: 대기 전부 + 최근 21일 안에 끝난 것
  var d = new Date(); d.setDate(d.getDate() - 21); var cut = Utilities.formatDate(d, TZ, 'yyyy-MM-dd');
  return list.filter(function (o) { return o.st === '대기' || (o.shipped || o.upd || o.at).slice(0, 10) >= cut; });
}

/* ---------- 화면이 부르는 단 하나의 입구 ---------- */
// 생산 암호로 들어온 사람이 쓸 수 있는 기능 (보기 + 준비완료·송장부착만)
var LINE_FNS = ['lineBoot', 'lineMark', 'lineItem', 'lineBox', 'ver'];
function api(pin, fn, arg) {
  var set = settings_(), p = String(pin || ''), role = 'office';
  if (set['암호'] && p !== set['암호']) {
    if (set['생산암호'] && p === set['생산암호']) role = 'line';
    else return { needPin: true, version: APP_VERSION };
  }
  if (!API.hasOwnProperty(fn)) throw new Error('없는 기능: ' + fn);
  if (role === 'line' && LINE_FNS.indexOf(fn) < 0) throw new Error('생산 화면에서는 쓸 수 없는 기능입니다');
  return API[fn](arg || {}, set, role);
}
// 생산 화면에 보내는 주문 모양: 받는분은 이름만(v9, 거래처명(받는분) 표시용), 전화·주소·보내는분·원문은 빼고 생산에 필요한 것만
function lineSlim_(o) { var x = {}; ['id', 'at', 'due', 'cust', 'recv', 'items', 'memo', 'ship', 'carrier', 'printed', 'box', 'ready', 'readyBy', 'tagged', 'taggedBy', 'itemReady', 'mode', 'parent', 'st', 'who', 'raw', 'spec', 'specOk', 'boxReal'].forEach(function (k) { x[k] = o[k]; }); return x; }
var API = {
  boot: function (a, set) {
    var items = [];
    try { var m = ss_().getSheetByName('품목마스터'); if (m && m.getLastRow() > 1) { var seen = {}; m.getRange(2, 1, m.getLastRow() - 1, 3).getValues().forEach(function (r) { var n = str_(r[1]); if (n && !seen[n]) { seen[n] = 1; items.push(n); } }); } } catch (e) {}
    var all = allOrders_();
    return { version: APP_VERSION, role: 'office', pinOn: !!set['암호'], linePinOn: !!set['생산암호'], today: Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'), orders: recent_(all), addrHist: addrHist_(all), learn: learnList_(), specs: specList_(), custs: custs_(), items: items,
      sender: { name: set['보내는분'] || '써브텍', phone: set['보내는분전화'] || '', addr: set['보내는분주소'] || '' }, histCount: Math.max(0, sheet_(T.HIST, HH).getLastRow() - 1) };
  },

  // 주문 저장: id 없으면 새로, 있으면 그 줄을 고침. {orders:[…]} → {orders:[저장된 것]}
  saveOrders: function (a) {
    var list = a.orders || []; if (!list.length) throw new Error('저장할 주문이 없습니다');
    return lock_(function () {
      var sh = sheet_(T.ORD, OH), n = sh.getLastRow(), ids = n < 2 ? [] : sh.getRange(2, 1, n - 1, 1).getValues().map(function (r) { return str_(r[0]); }), used = ids.concat(deletedIds_());
      var stamp = now_(), base = Utilities.formatDate(new Date(), TZ, 'yyMMdd-HHmmss'), add = [], out = [], isNew = {};
      list.forEach(function (o, i) {
        if (!o.items || !o.items.length) throw new Error('품목이 없는 주문이 있습니다' + (o.cust ? ': ' + o.cust : ''));
        o.upd = stamp;
        if (o.id) { var k = ids.indexOf(o.id); if (k < 0) throw new Error('주문을 찾을 수 없습니다: ' + o.id);
          var cur = fromRow_(sh.getRange(k + 2, 1, 1, OH.length).getValues()[0]); ['ready', 'readyBy', 'tagged', 'taggedBy', 'itemReady', 'specOk', 'boxReal'].forEach(function (f) { o[f] = cur[f]; });   // 생산이 누른 준비완료·송장부착은 사무실 저장으로 덮어쓰지 않음
          sh.getRange(k + 2, 1, 1, OH.length).setValues([toRow_(o)]); }
        else { var j = 1; while (used.indexOf('O' + base + '-' + j) >= 0) j++; o.id = 'O' + base + '-' + j; isNew[o.id] = 1; used.push(o.id); o.at = o.at || stamp; o.st = o.st || '대기'; add.push(toRow_(o)); }   // 같은 초에 저장해도 ID가 겹치지 않게
        out.push(o);
      });
      if (add.length) sh.getRange(sh.getLastRow() + 1, 1, add.length, OH.length).setValues(add);
      learn_(out); specAdd_(out.filter(function (o) { return isNew[o.id]; }));
      return { orders: out, custs: custs_() };
    });
  },

  // v20: 나중에 온 카톡(답장·"같이 …")을 기존 대기 주문에 더함 {adds:[{id, items, memo, due, dueSaid, carrier, pay, claim, mode, ship, branch, msg, addr, recv, phone, raw}]}
  //  · 품목은 뒤에 붙임(생산이 해 둔 품목 체크는 그대로), 배송·출고 예정은 새 메시지에 적힌 것만 바꿈, 준비완료·송장부착은 꺼짐(새 품목은 아직 안 됨)
  addToOrders: function (a) {
    var list = a.adds || []; if (!list.length) throw new Error('더할 주문이 없습니다');
    return lock_(function () {
      var warn = [], out = [];
      list.forEach(function (x) {
        if (!x.items || !x.items.length) throw new Error('더할 품목이 없습니다');
        out = out.concat(patch_([x.id], function (o) {
          if (o.st !== '대기') throw new Error(o.cust + ': 대기 중인 주문이 아닙니다 (지금: ' + o.st + ')');
          mergeAdd_(o, x); if (o.printed) warn.push(o.cust);
        }));
      });
      return { orders: out, warn: warn };
    });
  },

  // v23: 출하서에서 체크한 주문을 한 거래처로 묶기 {ids, cust} — 출하서 엑셀은 같은 거래처를 한 번호(직송 1, 2 …)로 묶음
  //  · 거래처명이 다른 주문은 거래처를 바꾸고, 받는분이 비어 있으면 원래 거래처명을 받는분으로 (직송 받는 곳이 거래처로 들어간 경우)
  bundleCust: function (a) {
    var cust = String(a.cust || '').trim(); if (!cust || cust.length > 60) throw new Error('거래처명을 넣으세요');
    if (!a.ids || a.ids.length < 2) throw new Error('2건 이상 체크하세요');
    return lock_(function () { return { orders: patch_(a.ids, function (o) {
      if (o.st !== '대기') throw new Error(o.cust + ': 대기 중인 주문만 묶을 수 있습니다');
      if (nz_(o.cust) === nz_(cust)) return;
      if (!o.recv) o.recv = o.cust; else o.memo = ['원래 거래처 ' + o.cust, o.memo].filter(Boolean).join(' / ');
      o.cust = cust; }) }; });
  },

  // v24: 업체별 특이사항 — 카톡 대화 파일에서 배운 것 넣기 {rows:[{cust, hist:[[항목…]…], ex:{항목:글}}]} (같은 거래처는 덮어씀, 끈 항목은 유지)
  specLearn: function (a) {
    var rows = a.rows || []; if (!rows.length) throw new Error('넣을 내용이 없습니다');
    return lock_(function () {
      var sh = sheet_(T.SPC, PH), cur = rows_(sh, PH.length), at = {}, stamp = now_(), n = 0;
      cur.forEach(function (r, i) { at[nz_(r[0])] = i; });
      rows.forEach(function (x) {
        var k = nz_(x.cust); if (!k) return; var hist = (x.hist || []).slice(-20), ex = x.ex || {};
        if (k in at) { var r = cur[at[k]]; r[1] = JSON.stringify(hist); r[2] = JSON.stringify(ex); r[4] = stamp; }
        else { at[k] = cur.length; cur.push([String(x.cust).slice(0, 40), JSON.stringify(hist), JSON.stringify(ex), '[]', stamp]); }
        n++;
      });
      writeAll_(sh, PH, cur);
      return { specs: specList_(), n: n };
    });
  },
  // 특이사항 경고 끄기/켜기 {cust, k, off}
  specOff: function (a) {
    return lock_(function () {
      var sh = sheet_(T.SPC, PH), cur = rows_(sh, PH.length), k = nz_(a.cust), r = cur.filter(function (x) { return nz_(x[0]) === k; })[0];
      if (!r) throw new Error('거래처를 찾을 수 없습니다');
      var off = jp_(r[3], []).filter(function (x) { return x !== a.k; }); if (a.off) off.push(a.k);
      r[3] = JSON.stringify(off); r[4] = now_(); writeAll_(sh, PH, cur);
      return { specs: specList_() };
    });
  },

  // 상태 바꾸기: {ids, st:'대기'|'출고완료'|'취소', shipped:'yyyy-MM-dd'}
  setStatus: function (a) {
    if (['대기', '출고완료', '취소'].indexOf(a.st) < 0) throw new Error('상태가 올바르지 않습니다');
    return lock_(function () { return { orders: patch_(a.ids, function (o) { o.st = a.st; o.shipped = a.st === '출고완료' ? (a.shipped || Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd')) : ''; }) }; });
  },

  // 출고 예정 한꺼번에 바꾸기: {ids, due:'yyyy-MM-dd'|'준비되면' 등}
  setDue: function (a) {
    var due = String(a.due || '').trim(); if (!due || due.length > 20) throw new Error('출고 예정이 올바르지 않습니다');
    return lock_(function () { return { orders: patch_(a.ids, function (o) { o.due = due; }) }; });
  },

  // 송장 엑셀을 뽑았다고 표시 + 박스·운임을 송장기록에 남김(다음 추천에 씀). {ids, hist:[[일자,운송,받는분,품목,박스수,박스타입,운임]]}
  markPrinted: function (a) {
    return lock_(function () {
      var stamp = now_(), out = patch_(a.ids, function (o) { o.printed = a.undo ? '' : stamp; if (a.box && a.box[o.id]) o.box = a.box[o.id]; });
      if (!a.undo && a.hist && a.hist.length) { var h = sheet_(T.HIST, HH); h.getRange(h.getLastRow() + 1, 1, a.hist.length, HH.length).setValues(a.hist.map(function (r) { return [r[0], r[1], r[2], r[3], r[4], r[5], r[6] || '', '앱']; })); }
      return { orders: out };
    });
  },

  // 하루 마감(출하서): 나간 주문을 출고완료로, 그날 나간 것·남은 것을 출하기록에 남김. {date, shippedIds}
  // 출하서 확인용: 아무것도 안 바꾸고 지금 상태로 출하서 내용만 만듦 {date, ids:[체크한 대기 주문]} — 실무자가 중간중간 확인할 때 (v15)
  dayPreview: function (a) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(a.date || '')) throw new Error('날짜가 올바르지 않습니다');
    var ids = a.ids || [], all = allOrders_();
    var shipped = all.filter(function (o) { return (o.st === '출고완료' && o.shipped === a.date) || (o.st === '대기' && ids.indexOf(o.id) >= 0); }).map(function (o) { var x = snap_(o); if (o.st === '대기') x.shipped = a.date; return x; });
    return { report: { date: a.date, made: now_(), preview: true, shipped: shipped, pending: all.filter(function (o) { return o.st === '대기' && ids.indexOf(o.id) < 0; }).map(snap_) } };
  },
  closeDay: function (a) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(a.date || '')) throw new Error('날짜가 올바르지 않습니다');
    return lock_(function () {
      var changed = (a.shippedIds && a.shippedIds.length) ? patch_(a.shippedIds, function (o) { o.st = '출고완료'; o.shipped = a.date; }) : [];
      var all = allOrders_(), slim = snap_;
      var snap = { date: a.date, made: now_(), shipped: all.filter(function (o) { return o.st === '출고완료' && o.shipped === a.date; }).map(slim), pending: all.filter(function (o) { return o.st === '대기'; }).map(slim) };
      var js = JSON.stringify(snap), parts = [a.date, snap.made, snap.shipped.length, snap.pending.length];
      for (var i = 0; i < js.length; i += 40000) parts.push(js.slice(i, i + 40000));
      var sh = sheet_(T.RPT, ['날짜', '만든시각', '출고건수', '대기건수', '내용']), n = sh.getLastRow(), row = n + 1;
      if (n > 1) { var ds = sh.getRange(2, 1, n - 1, 1).getValues(); for (var k = 0; k < ds.length; k++) if (str_(ds[k][0]).slice(0, 10) === a.date) { row = k + 2; sh.getRange(row, 1, 1, sh.getLastColumn()).clearContent(); break; } }
      sh.getRange(row, 1, 1, parts.length).setValues([parts]);
      return { orders: changed, report: snap };
    });
  },
  // 월 파일 재료: {month:'2026-11'} → 그 달에 출고된 주문 전부 + 그 달 마감 기록(날짜별 대기 목록)
  monthData: function (a) {
    if (!/^\d{4}-\d{2}$/.test(a.month || '')) throw new Error('달이 올바르지 않습니다');
    var shipped = allOrders_().filter(function (o) { return o.st === '출고완료' && String(o.shipped).slice(0, 7) === a.month; }).map(snap_), pend = {};
    var sh = sheet_(T.RPT, ['날짜', '만든시각', '출고건수', '대기건수', '내용']), n = sh.getLastRow();
    if (n > 1) sh.getRange(2, 1, n - 1, sh.getLastColumn()).getValues().forEach(function (r) { var d = str_(r[0]).slice(0, 10); if (d.slice(0, 7) !== a.month) return; try { pend[d] = JSON.parse(r.slice(4).map(str_).join('')).pending || []; } catch (e) {} });
    return { month: a.month, shipped: shipped, pending: pend };
  },
  reports: function () { return { list: rows_(sheet_(T.RPT, ['날짜', '만든시각', '출고건수', '대기건수', '내용']), 4).filter(function (r) { return r[0]; }).map(function (r) { return { date: str_(r[0]).slice(0, 10), made: str_(r[1]), shipped: +r[2] || 0, pending: +r[3] || 0 }; }).reverse().slice(0, 60) }; },
  report: function (a) {
    var sh = sheet_(T.RPT, ['날짜', '만든시각', '출고건수', '대기건수', '내용']), n = sh.getLastRow(); if (n < 2) throw new Error('출하 기록이 없습니다');
    var v = sh.getRange(2, 1, n - 1, sh.getLastColumn()).getValues();
    for (var i = 0; i < v.length; i++) if (str_(v[i][0]).slice(0, 10) === a.date) return { report: JSON.parse(v[i].slice(4).map(str_).join('')) };
    throw new Error('그 날짜의 출하 기록이 없습니다');
  },

  // 출고 기록 (일부 출고·날짜): {id, date, lines:[{k:품목번호, qty:실제 출고, why:사유}], rest:'keep'|'drop'}
  //  · 주문 줄은 '나간 만큼'으로 바뀌고 출고완료(출고일=date). 품목마다 ord(주문 수량)·why(사유)를 남김 → 출하서 적요
  //  · 덜 나간 수량은 rest='keep' 이면 잔량 주문(대기, 원주문=id)으로 새로 만듦, 'drop' 이면 안 만듦
  shipOrder: function (a) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(a.date || '')) throw new Error('출고 날짜가 올바르지 않습니다');
    return lock_(function () {
      var sh = sheet_(T.ORD, OH), n = sh.getLastRow(), v = n < 2 ? [] : sh.getRange(2, 1, n - 1, OH.length).getValues(), k = -1, ids = {};
      v.forEach(function (r, i) { var id = str_(r[0]); ids[id] = 1; if (id === a.id) k = i; }); deletedIds_().forEach(function (id) { ids[id] = 1; });
      if (k < 0) throw new Error('주문을 찾을 수 없습니다: ' + a.id);
      var o = fromRow_(v[k]); if (o.st !== '대기') throw new Error('대기 중인 주문만 출고할 수 있습니다 (지금: ' + o.st + ')');
      var lines = a.lines || [], shipped = [], rest = [], stamp = now_();
      o.items.forEach(function (it, i) {
        var L = lines.filter(function (x) { return +x.k === i; })[0], full = it.qty === '' || it.qty == null ? null : +it.qty;
        var q = L ? L.qty : full; q = q === '' || q == null ? full : +q;
        if (q != null && (!isFinite(q) || q < 0)) throw new Error('출고 수량이 올바르지 않습니다: ' + it.name);
        if (full != null && q > full) throw new Error(it.name + ': 주문(' + full + ')보다 많이 출고할 수 없습니다');
        var why = L && L.why ? String(L.why) : '';
        if (full != null && q < full) {
          if (q > 0) shipped.push(Object.assign({}, it, { qty: q, ord: it.ord || full, why: why }));
          var rr = Object.assign({}, it, { qty: full - q }); delete rr.ord; delete rr.why; rest.push(rr);
        } else shipped.push(Object.assign({}, it, why ? { why: why } : {}));
        if (full != null && q < full && !why) throw new Error(it.name + ': 덜 나간 사유를 골라주세요');
      });
      if (!shipped.length) throw new Error('나간 품목이 없습니다. 하나도 안 나갔으면 출고하지 말고 대기로 두세요');
      var out = [], whyAll = shipped.filter(function (x) { return x.why; }).map(function (x) { return x.why; });
      o.items = shipped; o.st = '출고완료'; o.shipped = a.date; o.upd = stamp;
      sh.getRange(k + 2, 1, 1, OH.length).setValues([toRow_(o)]); out.push(o);
      if (rest.length && a.rest !== 'drop') {
        var r = JSON.parse(JSON.stringify(o)), base = String(o.parent || o.id).replace(/-r\d+$/, ''), j = 1;
        while (ids[base + '-r' + j]) j++;
        r.id = base + '-r' + j; r.parent = o.parent || o.id; r.items = rest; r.st = '대기'; r.shipped = ''; r.printed = ''; r.box = []; r.boxReal = null; r.itemReady = {}; r.ready = ''; r.readyBy = ''; r.tagged = ''; r.taggedBy = '';
        r.due = '준비되면'; r.memo = ['잔량' + (whyAll.length ? ' (' + uniq_(whyAll).join(', ') + ')' : ''), o.memo].filter(Boolean).join(' / '); r.upd = stamp;
        sh.getRange(sh.getLastRow() + 1, 1, 1, OH.length).setValues([toRow_(r)]); out.push(r);
      }
      return { orders: out };
    });
  },

  // 삭제: 주문 줄을 지우고 삭제기록 탭에 30일 보관 (되살리기 가능). {ids}
  deleteOrders: function (a) {
    if (!a.ids || !a.ids.length) throw new Error('지울 주문을 고르세요');
    return lock_(function () {
      var sh = sheet_(T.ORD, OH), n = sh.getLastRow(), v = n < 2 ? [] : sh.getRange(2, 1, n - 1, OH.length).getValues(), at = {}, stamp = now_();
      v.forEach(function (r, i) { at[str_(r[0])] = i; });
      a.ids.forEach(function (id) { if (!(id in at)) throw new Error('주문을 찾을 수 없습니다: ' + id); });
      var d = sheet_(T.DEL, DH), add = a.ids.map(function (id) { var r = v[at[id]].map(str_), o = fromRow_(v[at[id]]); return [stamp, id, o.cust, itemsText_(o.items), JSON.stringify(r)]; });
      d.getRange(d.getLastRow() + 1, 1, add.length, DH.length).setValues(add);
      a.ids.map(function (id) { return at[id] + 2; }).sort(function (x, y) { return y - x; }).forEach(function (row) { sh.deleteRow(row); });
      purgeDeleted_();
      return { deleted: a.ids };
    });
  },
  deletedList: function () {
    return lock_(function () { purgeDeleted_(); return { list: rows_(sheet_(T.DEL, DH), 4).map(function (r, i) { return { row: i + 2, at: str_(r[0]), id: str_(r[1]), cust: str_(r[2]), items: str_(r[3]) }; }).reverse() }; });
  },
  restoreOrders: function (a) {   // {ids} → 주문 탭에 다시 넣고 삭제기록에서 뺌
    return lock_(function () {
      var d = sheet_(T.DEL, DH), v = rows_(d, DH.length), sh = sheet_(T.ORD, OH), n = sh.getLastRow(), have = {}, out = [], rm = [];
      (n < 2 ? [] : sh.getRange(2, 1, n - 1, 1).getValues()).forEach(function (r) { have[str_(r[0])] = 1; });
      v.forEach(function (r, i) {
        var id = str_(r[1]); if ((a.ids || []).indexOf(id) < 0) return;
        var row = JSON.parse(str_(r[4])); while (row.length < OH.length) row.push(''); row = row.slice(0, OH.length);
        if (have[id]) { var j = 1; while (have[id + '-b' + j]) j++; id = id + '-b' + j; row[0] = id; }   // 같은 ID가 이미 있으면 새 ID로 되살림
        sh.getRange(sh.getLastRow() + 1, 1, 1, OH.length).setValues([row]); have[id] = 1; out.push(fromRow_(row));
        rm.push(i + 2);
      });
      if (!rm.length) throw new Error('되살릴 주문을 찾을 수 없습니다');
      rm.sort(function (x, y) { return y - x; }).forEach(function (row) { d.deleteRow(row); });
      return { orders: out };
    });
  },

  /* ----- 학습 (나누기에서 고친 것 기억) ----- */
  learnSave: function (a) {   // {rows:[{kind, cust, from, to}]} — 같은 종류·거래처·원래 글이면 바꿀 값만 고침
    return lock_(function () {
      var sh = sheet_(T.LRN, LH), v = rows_(sh, LH.length), stamp = now_(), key = function (k, c, f) { return k + '|' + nz_(c) + '|' + nz_(f); }, at = {};
      v.forEach(function (r, i) { at[key(str_(r[0]), r[1], r[2])] = i; });
      (a.rows || []).forEach(function (x) {
        if (['opt', 'name'].indexOf(x.kind) < 0 || !String(x.from || '').trim() || !String(x.to || '').trim()) throw new Error('학습 내용이 올바르지 않습니다');
        var row = [x.kind, x.kind === 'opt' ? '' : String(x.cust || ''), String(x.from).trim(), String(x.to).trim(), stamp], k = key(row[0], row[1], row[2]);
        if (k in at) v[at[k]] = row; else { at[k] = v.length; v.push(row); }
      });
      if (v.length) sh.getRange(2, 1, v.length, LH.length).setValues(v.map(function (r) { return r.map(str_); }));
      return { learn: learnList_() };
    });
  },
  learnDelete: function (a) {   // {rows:[{kind, cust, from}]}
    return lock_(function () {
      var sh = sheet_(T.LRN, LH), v = rows_(sh, 3), del = {};
      (a.rows || []).forEach(function (x) { del[x.kind + '|' + nz_(x.cust) + '|' + nz_(x.from)] = 1; });
      for (var i = v.length - 1; i >= 0; i--) if (del[str_(v[i][0]) + '|' + nz_(v[i][1]) + '|' + nz_(v[i][2])]) sh.deleteRow(i + 2);
      return { learn: learnList_() };
    });
  },

  /* ----- 거래처 주소록 ----- */
  custSave: function (a) {   // {row(시트 줄 번호, 없으면 새로), cust:{…}}
    var c = a.cust || {}; if (!String(c.name || '').trim()) throw new Error('거래처 이름을 넣어주세요');
    return lock_(function () { var sh = sheet_(T.CUST, CH); c.upd = now_(); var r = a.row >= 2 && a.row <= sh.getLastRow() ? a.row : sh.getLastRow() + 1;
      sh.getRange(r, 1, 1, CH.length).setValues([CK_.map(function (k) { return c[k] == null ? '' : String(c[k]); })]); return { custs: custs_() }; });
  },
  // 엑셀에서 읽은 주소록 가져오기: 이름+주소가 같은 줄은 건너뛰고, 영업소만 있는 줄은 같은 이름에 채움
  custImport: function (a) {
    return lock_(function () {
      var sh = sheet_(T.CUST, CH), cur = rows_(sh, CH.length), key = function (n, ad) { return nz_(n) + '|' + nz_(ad); }, seen = {}, byName = {}, add = [], fill = 0;
      cur.forEach(function (r, i) { seen[key(r[0], r[3])] = 1; (byName[nz_(r[0])] = byName[nz_(r[0])] || []).push(i); });
      (a.rows || []).forEach(function (c) {
        var nm = String(c.name || '').trim(); if (!nm) return; var idx = byName[nz_(nm)];
        if (!c.addr && (c.kd || c.ds)) {   // 영업소만
          if (idx) { idx.forEach(function (i) { if (c.kd && !cur[i][4]) { cur[i][4] = c.kd; fill++; } if (c.ds && !cur[i][5]) { cur[i][5] = c.ds; fill++; } }); return; }
        } else if (seen[key(nm, c.addr)]) { if (idx) idx.forEach(function (i) { if (c.kd && !cur[i][4]) { cur[i][4] = c.kd; fill++; } if (c.ds && !cur[i][5]) { cur[i][5] = c.ds; fill++; } if (c.phone && !cur[i][1]) { cur[i][1] = c.phone; fill++; } }); return; }
        seen[key(nm, c.addr)] = 1; var row = CK_.map(function (k) { return c[k] == null ? '' : String(c[k]); }); row[13] = now_();
        cur.push(row); (byName[nz_(nm)] = byName[nz_(nm)] || []).push(cur.length - 1); add.push(row);
      });
      if (cur.length) sh.getRange(2, 1, cur.length, CH.length).setValues(cur.map(function (r) { return r.map(str_); }));
      return { added: add.length, filled: fill, custs: custs_() };
    });
  },

  /* ----- 송장 기록 (박스 추천용) ----- */
  histImport: function (a) {   // {rows:[[일자,운송,받는분,품목,박스수,박스타입,운임]]} — 이미 있는 줄은 건너뜀
    return lock_(function () {
      var sh = sheet_(T.HIST, HH), seen = {}, add = [], k = function (r) { return [str_(r[0]), r[1], r[2], r[3], r[4], r[5]].join('|'); };
      rows_(sh, HH.length).forEach(function (r) { seen[k(r)] = 1; });
      (a.rows || []).forEach(function (r) { if (!r[3] || seen[k(r)]) return; seen[k(r)] = 1; add.push([r[0] || '', r[1], r[2] || '', r[3], r[4] || '', r[5] || '', r[6] || '', '가져오기']); });
      if (add.length) sh.getRange(sh.getLastRow() + 1, 1, add.length, HH.length).setValues(add);
      return { added: add.length, total: sh.getLastRow() - 1 };
    });
  },
  recData: function () {   // 추천 계산용: [운송, 받는분, 품목, 박스수, 박스타입, 운임, 출처] 최근 8000줄 + 생산이 고친 실제 박스(v25)
    var r = rows_(sheet_(T.HIST, HH), HH.length); if (r.length > 8000) r = r.slice(r.length - 8000);
    var def = settings_()['보내는분'] || '써브텍', nm = function (o) { if (!o.recv) return o.cust || ''; if ((o.sender && o.sender !== def) || !o.cust || o.recv.indexOf(o.cust) >= 0) return o.recv; return o.cust + ' ' + o.recv; };   // Out.html recvName 과 같은 규칙
    var real = allOrders_().filter(function (o) { return o.boxReal && o.boxReal.box && o.boxReal.box.length && o.st !== '취소'; })
      .map(function (o) { return [o.carrier || '', nm(o), (o.items || []).map(function (i) { return { name: i.name, qty: i.qty }; }), o.boxReal.box]; });
    return { hist: r.map(function (x) { return [str_(x[1]), str_(x[2]), str_(x[3]), +x[4] || 0, str_(x[5]), +x[6] || 0, str_(x[7])]; }), real: real };
  },
  setPin: function (a) {   // 암호 켜기/바꾸기/끄기 {pin, kind:'office'|'line'} (사무실 암호를 알고 들어온 사람만 여기까지 옴)
    var key = a.kind === 'line' ? '생산암호' : '암호';
    return lock_(function () { var sh = sheet_(T.SET, ['항목', '값', '설명']), v = rows_(sh, 1); for (var i = 0; i < v.length; i++) if (str_(v[i][0]) === key) { sh.getRange(i + 2, 2).setValue(String(a.pin || '')); return { ok: true }; }
      sh.getRange(sh.getLastRow() + 1, 1, 1, 3).setValues([[key, String(a.pin || ''), key === '생산암호' ? '생산 화면(?view=line)용 암호. 보기·준비완료·송장부착만 됨' : '']]); return { ok: true }; });
  },

  // 오래된 주문 찾기: 화면에 없는 것(21일보다 전에 끝난 주문) 중 낱말이 모두 들어간 것, 최근 것부터 100건
  searchOld: function (a) {
    var t = String(a.q || '').split(/\s+/).map(nz_).filter(Boolean); if (!t.length) throw new Error('찾을 말을 넣어주세요');
    var all = allOrders_(), shown = {}; recent_(all).forEach(function (o) { shown[o.id] = 1; });
    var hit = all.filter(function (o) { if (shown[o.id]) return false; var x = nz_([o.cust, o.recv, o.addr, o.phone, o.memo, o.ship, itemsText_(o.items)].join(' ')); return t.every(function (w) { return x.indexOf(w) >= 0; }); })
      .sort(function (x, y) { return String(y.shipped || y.at).localeCompare(String(x.shipped || x.at)); });
    return { orders: hit.slice(0, 100), more: hit.length > 100 };
  },
  // 주문 전체 백업 (모든 상태, 주소록 포함) — 화면이 엑셀로 만듦 (v17)
  backupAll: function () {
    var sh = sheet_(T.ORD, OH), n = sh.getLastRow(), c = sheet_(T.CUST, CH), cn = c.getLastRow();
    return { orders: [OH].concat(n < 2 ? [] : sh.getRange(2, 1, n - 1, OH.length).getValues().map(function (r) { return r.map(str_); })),
      custs: [CH].concat(cn < 2 ? [] : c.getRange(2, 1, cn - 1, CH.length).getValues().map(function (r) { return r.map(str_); })), at: now_() };
  },
  ver: function () { return { version: APP_VERSION }; },   // 화면이 새 버전인지 확인용 (가벼움)

  /* ----- 생산 화면 ----- */
  // 품목별 준비 {id, k:품목번호, qty:준비된 수량(빈칸이면 전부, 0이면 지움), by} (v17)
  //  · 품목이 전부 준비되면 주문 준비완료도 켜짐, 하나라도 덜 되면 준비완료·송장부착은 꺼짐
  lineItem: function (a) {
    return lock_(function () {
      var stamp = now_(), by = String(a.by || '').slice(0, 20), out = patch_([a.id], function (o) {
        if (o.st !== '대기') throw new Error('대기 중인 주문이 아닙니다 (지금: ' + o.st + ')');
        var it = o.items[+a.k]; if (!it) throw new Error('품목을 찾을 수 없습니다');
        if (a.specOk && o.spec && o.spec.length && !o.specOk) o.specOk = stamp + ' ' + by;
        var full = it.qty === '' || it.qty == null ? 1 : +it.qty, q = a.qty === '' || a.qty == null ? full : +a.qty;
        if (!isFinite(q) || q < 0) throw new Error('수량이 올바르지 않습니다');
        if (q > full) throw new Error(it.name + ': 주문(' + full + ')보다 많이 넣을 수 없습니다');
        var m = readyMap_(o); if (q > 0) m[a.k] = { n: it.name, q: q, by: by, at: stamp }; else delete m[a.k];
        o.itemReady = m;
        var all = o.items.every(function (x, i) { var f = x.qty === '' || x.qty == null ? 1 : +x.qty; return m[i] && m[i].q >= f; });
        if (all && !o.ready) { o.ready = stamp; o.readyBy = by; }
        if (!all && o.ready) { o.ready = ''; o.readyBy = ''; o.tagged = ''; o.taggedBy = ''; undoDue_(o); }
      });
      return { order: lineSlim_(out[0]) };
    });
  },
  // v25: 생산이 실제로 쓴 박스 {id, box:[{k,b}], by} — 박스 추천 학습용 (송장·출하서는 안 바꿈). box가 비면 지움
  lineBox: function (a) {
    var ok = ['극소', '소', '중', '대', '대2'], box = (a.box || []).map(function (x) { return { k: String(x.k || ''), b: Math.round(+x.b || 0) }; }).filter(function (x) { return x.b > 0 && x.b < 1000 && ok.indexOf(x.k) >= 0; });
    if ((a.box || []).length && !box.length) throw new Error('박스를 읽지 못했습니다 (예: 대3 중1)');
    return lock_(function () {
      var stamp = now_(), by = String(a.by || '').slice(0, 20), out = patch_([a.id], function (o) {
        o.boxReal = box.length ? { box: box, by: by, at: stamp } : null; });
      return { order: lineSlim_(out[0]) };
    });
  },
  lineBoot: function () {
    return { version: APP_VERSION, today: Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'), role: 'line', orders: allOrders_().filter(function (o) { return o.st === '대기'; }).map(lineSlim_) };
  },
  // {id, what:'ready'|'tagged', on:true|false, by:'이름'} — 송장부착을 켜면 준비완료도 같이, 준비완료를 끄면 송장부착도 같이 끔
  lineMark: function (a) {
    if (['ready', 'tagged'].indexOf(a.what) < 0) throw new Error('버튼이 올바르지 않습니다');
    return lock_(function () {
      var stamp = now_(), by = String(a.by || '').slice(0, 20), out = patch_([a.id], function (o) {
        if (o.st !== '대기') throw new Error('대기 중인 주문이 아닙니다 (지금: ' + o.st + ')');
        if (a.on && a.specOk && o.spec && o.spec.length && !o.specOk) o.specOk = stamp + ' ' + by;   // v24: 작업 전 특이사항 확인
        if (a.on) { o[a.what] = stamp; o[a.what + 'By'] = by; if (a.what === 'tagged' && !o.ready) { o.ready = stamp; o.readyBy = by; } o.itemReady = fullReady_(o, by);
          // v19: 날짜 미정(준비되면·"11/20 또는 11/23" 등) 주문에 송장부착·출고준비 → 출고 예정을 오늘로 (원래 글은 적요 앞에 남김)
          if (a.what === 'tagged' && !/^\d{4}-\d{2}-\d{2}$/.test(o.due || '')) { if (o.due) o.memo = [DUE_MARK + o.due + ')', o.memo].filter(Boolean).join(' / '); o.due = stamp.slice(0, 10); } }
        else { o[a.what] = ''; o[a.what + 'By'] = ''; if (a.what === 'ready') { o.tagged = ''; o.taggedBy = ''; o.itemReady = {}; }
          // 송장부착 취소 → 옮겼던 예정을 되돌림
          if (!o.tagged) undoDue_(o); }
      });
      return { order: lineSlim_(out[0]) };
    });
  },
};

// 출하 기록·월 파일에 넣는 주문 모양. own = 받는분·주소가 주문에 따로 적힌 건 (출하서 '받는분' 칸은 이때만 채움 — 단골 기본 주소는 비움)
function snap_(o) {
  var own = !!o.recv || !!o.sender || (!!o.addr && nz_(o.raw).indexOf(nz_(o.addr).slice(0, 8)) >= 0), x = {};
  ['id', 'due', 'cust', 'items', 'memo', 'recv', 'phone', 'phone2', 'addr', 'branch', 'ship', 'carrier', 'pay', 'claim', 'mode', 'sender', 'senderPhone', 'senderAddr', 'msg', 'box', 'printed', 'shipped', 'stmt', 'tax', 'parent'].forEach(function (k) { x[k] = o[k]; });
  x.own = own; return x;
}
// 거래처별 최근 받는 곳 5개 (주문 탭 전체에서, 최근 것부터)
function addrHist_(list) {
  var m = {};
  list.slice().sort(function (a, b) { return String(b.at).localeCompare(String(a.at)); }).forEach(function (o) {
    if (!o.addr && !o.branch) return; var k = nz_(o.cust); if (!k) return; var a = m[k] || (m[k] = []);
    if (a.length >= 5 || a.some(function (x) { return nz_(x.addr) === nz_(o.addr) && nz_(x.recv) === nz_(o.recv) && x.branch === o.branch; })) return;
    a.push({ recv: o.recv, phone: o.phone, phone2: o.phone2, addr: o.addr, branch: o.branch, at: String(o.at).slice(0, 10) });
  });
  return m;
}
function learnList_() { return rows_(sheet_(T.LRN, LH), LH.length).filter(function (r) { return r[0] && r[2]; }).map(function (r) { return { kind: str_(r[0]), cust: str_(r[1]), from: str_(r[2]), to: str_(r[3]), at: str_(r[4]) }; }); }
// 품목 준비 표: {품목번호: {n:품목명, q:준비 수량}} — 품목명이 바뀐 칸은 버림 (사무실이 품목을 고친 경우)
//  · 준비완료나 송장부착이 켜진 주문은 모든 품목을 다 준비된 것으로 봄 (v18 — 버튼으로 켠 것·v17 전에 켠 것 모두)
function readyMap_(o) { var m = {}, src = o.itemReady || {}; Object.keys(src).forEach(function (k) { var it = o.items[+k]; if (it && src[k] && src[k].n === it.name) m[k] = src[k]; });
  if (o.ready || o.tagged) o.items.forEach(function (it, i) { var f = it.qty === '' || it.qty == null ? 1 : +it.qty; if (!m[i] || m[i].q < f) m[i] = { n: it.name, q: f, by: o.taggedBy || o.readyBy || '', at: o.ready || o.tagged }; });
  return m; }
// 기존 주문 o 에 나중에 온 메시지 x 를 더함 (화면 Index.html 의 mergeAdd 와 같은 규칙)
function mergeAdd_(o, x) {
  var its = (x.items || []).map(function (i) { return { name: str_(i.name), sensor: str_(i.sensor), qty: i.qty === '' || i.qty == null ? '' : +i.qty, unit: str_(i.unit), note: str_(i.note) }; }).filter(function (i) { return i.name; });
  var memo = str_(x.memo), at = now_();
  its.forEach(function (i) { i.add = at; });   // 생산 화면에 "추가" 표시 (v21)
  if (memo && its.length === 1) { its[0].note = [its[0].note, memo].filter(Boolean).join(' · '); memo = ''; }
  o.items = o.items.concat(its);
  if (memo) o.memo = [o.memo, '추가분: ' + memo].filter(Boolean).join(' / ');
  if (o.tagged || o.ready) { o.ready = ''; o.readyBy = ''; o.tagged = ''; o.taggedBy = ''; undoDue_(o); }
  if (x.carrier) { o.carrier = x.carrier; o.pay = x.pay || ''; o.claim = !!x.claim; o.mode = x.mode || ''; if (x.ship) o.ship = x.ship; if (x.branch) o.branch = x.branch; }
  if (x.dueSaid && x.due) o.due = str_(x.due);
  if (x.addr && !o.addr) o.addr = str_(x.addr); if (x.recv && !o.recv) o.recv = str_(x.recv); if (x.phone && !o.phone) o.phone = str_(x.phone);
  if (x.msg) o.msg = [o.msg, str_(x.msg)].filter(Boolean).join(' ');
  if (x.raw) o.raw = [o.raw, '[추가] ' + str_(x.raw)].filter(Boolean).join('\n\n');
  if (x.spec && x.spec.length) { var have = {}; (o.spec || []).forEach(function (p) { have[p.k] = 1; }); o.spec = (o.spec || []).concat(x.spec.filter(function (p) { return p && p.k && !have[p.k]; })); o.specOk = ''; }
  return o;
}
// 특이사항 (v24) ---------------------------------------------------------
function jp_(v, d) { try { return v ? JSON.parse(v) : d; } catch (e) { return d; } }
function specList_() { return rows_(sheet_(T.SPC, PH), PH.length).filter(function (r) { return r[0]; }).map(function (r) { return { cust: str_(r[0]), hist: jp_(str_(r[1]), []), ex: jp_(str_(r[2]), {}), off: jp_(str_(r[3]), []) }; }); }
function writeAll_(sh, head, rows) { if (rows.length) sh.getRange(2, 1, rows.length, head.length).setValues(rows.map(function (r) { var x = r.slice(0, head.length); while (x.length < head.length) x.push(''); return x; })); }
// 새 주문을 저장하면 그 거래처의 최근 발주 목록에 이번 특이사항 항목을 더함 (없음 표시는 빼고, 20건까지) → 다음부터 평소 조건으로 알려줌
function specAdd_(list) {
  if (!list.length) return;
  var sh = sheet_(T.SPC, PH), cur = rows_(sh, PH.length), at = {}, stamp = now_(), ch = false;
  cur.forEach(function (r, i) { at[nz_(r[0])] = i; });
  list.forEach(function (o) {
    var k = nz_(o.cust); if (!k) return; var ks = (o.spec || []).filter(function (p) { return p && p.k && !p.neg; }), names = ks.map(function (p) { return p.k; });
    if (!(k in at)) { if (!names.length) return; at[k] = cur.length; cur.push([o.cust, '[]', '{}', '[]', stamp]); }
    var r = cur[at[k]], hist = jp_(str_(r[1]), []), ex = jp_(str_(r[2]), {});
    hist.push(names); if (hist.length > 20) hist = hist.slice(-20);
    ks.forEach(function (p) { if (!p.u) ex[p.k] = p.t || p.k; });
    r[1] = JSON.stringify(hist); r[2] = JSON.stringify(ex); r[4] = stamp; ch = true;
  });
  if (ch) writeAll_(sh, PH, cur);
}
// 송장부착으로 오늘로 옮겼던 출고 예정을 되돌림 (적요 앞 "(원래 예정: …)")
function undoDue_(o) { var mm = String(o.memo || '').match(/^\(원래 예정: (.*?)\)(?: \/ |$)/); if (mm) { o.due = mm[1]; o.memo = String(o.memo).slice(mm[0].length); } }
function fullReady_(o, by) { var m = {}, at = now_(); o.items.forEach(function (it, i) { m[i] = { n: it.name, q: it.qty === '' || it.qty == null ? 1 : +it.qty, by: by, at: at }; }); return m; }
function uniq_(a) { var s = {}; return a.filter(function (x) { if (s[x]) return false; s[x] = 1; return true; }); }
function deletedIds_() { return rows_(sheet_(T.DEL, DH), 2).map(function (r) { return str_(r[1]); }); }
function purgeDeleted_() {   // 삭제기록에서 30일 지난 줄 지우기
  var d = sheet_(T.DEL, DH), v = rows_(d, 1), cut = new Date(); cut.setDate(cut.getDate() - KEEP_DAYS);
  var c = Utilities.formatDate(cut, TZ, 'yyyy-MM-dd');
  for (var i = v.length - 1; i >= 0; i--) if (str_(v[i][0]).slice(0, 10) < c) d.deleteRow(i + 2);
}
function nz_(s) { return String(s == null ? '' : s).toLowerCase().replace(/[^0-9a-z가-힣]/g, ''); }
function custs_() { return rows_(sheet_(T.CUST, CH), CH.length).map(function (r, i) { var o = { row: i + 2 }; CK_.forEach(function (k, j) { o[k] = str_(r[j]); }); return o; }).filter(function (o) { return o.name; }); }
function patch_(ids, fn) {   // 주문 여러 건을 id 로 찾아 고침 (없는 id 가 하나라도 있으면 아무것도 안 바꿈)
  if (!ids || !ids.length) throw new Error('주문을 고르세요');
  var sh = sheet_(T.ORD, OH), n = sh.getLastRow(), v = n < 2 ? [] : sh.getRange(2, 1, n - 1, OH.length).getValues(), map = {}, stamp = now_(), out = [];
  v.forEach(function (r, i) { map[str_(r[0])] = i; });
  ids.forEach(function (id) { if (!(id in map)) throw new Error('주문을 찾을 수 없습니다: ' + id); });
  ids.forEach(function (id) { var o = fromRow_(v[map[id]]); fn(o); o.upd = stamp; sh.getRange(map[id] + 2, 1, 1, OH.length).setValues([toRow_(o)]); out.push(o); });
  return out;
}
// 거래처별 기본값 기억: 배송방법·보내는분·영업소·명세서/계산서 (주소는 자동으로 바꾸지 않는다 — 직송 주소가 섞이지 않게)
function learn_(orders) {
  var sh = sheet_(T.CUST, CH), cur = rows_(sh, CH.length), idx = {}, dirty = false;
  cur.forEach(function (r, i) { var k = nz_(r[0]); if (!(k in idx)) idx[k] = i; });
  orders.forEach(function (o) {
    var k = nz_(o.cust); if (!k) return; var i = idx[k];
    if (i == null) { var row = CK_.map(function () { return ''; }); row[0] = o.cust; cur.push(row); i = idx[k] = cur.length - 1; dirty = true; }
    var r = cur[i], set = function (c, v) { if (v && str_(r[c]) !== String(v)) { r[c] = String(v); dirty = true; } };
    set(6, o.ship); set(7, o.sender); set(8, o.senderPhone); set(9, o.senderAddr); set(10, o.stmt); set(11, o.tax);
    if (o.carrier === '경동') set(4, o.branch); if (o.carrier === '대신') set(5, o.branch);
  });
  if (dirty) sh.getRange(2, 1, cur.length, CH.length).setValues(cur.map(function (r) { return r.map(str_); }));
}
