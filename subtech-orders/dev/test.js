/**
 * 써브텍 주문앱 테스트 (node 만 있으면 됨) —   node subtech-orders/dev/test.js
 *  1) 카톡 나누기(Parse.html)  2) 엑셀 양식(Out.html)·엑셀 만들기/읽기(Xlsx.html)  3) 서버(Code.gs, 가짜 시트)  4) 템플릿·버전 검사
 * 견본의 이름·전화·주소는 모두 지어낸 것입니다 (실제 고객 정보 넣지 말 것).
 */
const fs = require('fs'), vm = require('vm'), path = require('path');
const D = path.join(__dirname, '..');
const load = f => { const m = { exports: {} }; new Function('module', 'XL', fs.readFileSync(path.join(D, f), 'utf8').replace(/<\/?script>/g, ''))(m, global.XL); return m.exports; };
const OP = load('Parse.html'), XL = global.XL = load('Xlsx.html'), OUT = load('Out.html');
let fail = 0; const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) fail++; };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m + (JSON.stringify(a) === JSON.stringify(b) ? '' : '\n      받은 값 ' + JSON.stringify(a) + '\n      기대 값 ' + JSON.stringify(b)));
const throws = (fn, m) => { try { fn(); ok(false, m); } catch (e) { ok(true, m + ' → ' + e.message); } };
const it = l => { const i = OP.itemParse(l); return i ? [i.name, i.sensor, i.qty, i.unit, i.note] : null; };

console.log('1) 카톡 나누기');
eq(it('H10    7단계    X    6  스티커있음'), ['H10 7단계', 'X', 6, '', '스티커있음'], '센서 X + 수량 + 메모');
eq(it('SV7 O 1000개 명판있슴'), ['SV7', 'O', 1000, '개', '명판있슴'], '센서 O + 개');
eq(it('STT-1.3 - 10개'), ['STT-1.3', '', 10, '개', ''], '이름 - 수량');
eq(it('STT-2.6DE       90'), ['STT-2.6DE', '', 90, '', ''], '이름 + 숫자만');
eq(it('습식센서 2M 5개'), ['습식센서 2M', '', 5, '개', ''], '규격 숫자(2M)와 수량 구분');
eq(it('SV500    7단계     X     4회로  1세트'), ['SV500 7단계 4회로', 'X', 1, '세트', ''], '세트');
eq(it('H200WF(화이트)-20'), ['H200WF(화이트)', '', 20, '', ''], '붙여 쓴 이름-수량');
eq(it('STF-7S-30'), ['STF-7S', '', 30, '', ''], '모델명 안의 - 와 수량 -');
eq(it('H10   X    50(스티커 있음)'), ['H10', 'X', 50, '', '(스티커 있음)'], '수량 뒤 괄호 메모');
eq(it('Sv7 블랙 8개(무센서)'), ['Sv7 블랙', 'X', 8, '개', '(무센서)'], '(무센서) → 센서 X');
ok(it('STT-2.6') === null && it('STT-10D') === null && it('네 알겠습니다') === null, '수량 없는 모델명·잡담은 품목 아님');
let o = OP.parseOrder('가나상사 발주\n\nSV7 - 30개\nSTT-1.3 - 10개\n\n광주광역시 북구 가나대로86\n홍길동대리 010-0000-1234\n * 세금계산서 가나상사로 발행요망', { today: '2026-11-17' });
ok(o.isOrder && o.cust === '가나상사' && o.items.length === 2 && o.addr === '광주광역시 북구 가나대로86' && o.recv === '홍길동대리' && o.phone === '010-0000-1234' && /세금계산서/.test(o.memo), '거래처·품목·주소·받는분·전화·메모');
o = OP.parseOrder('다라시스템 \n\nH10    7단계    X    6  스티커있음 \n파워코드2.5 2C      6개\n\n택배선불 청구 \n\n충북 증평군 증평읍 증천리21 마바건축\n01000005597');
ok(o.carrier === 'CJ' && o.pay === '선불' && o.claim && o.ship === undefined && o.shipRaw === '택배선불 청구' && o.phone === '010-0000-5597' && /증천리21/.test(o.addr), '택배선불 청구 → CJ·선불·청구, 붙여 쓴 전화');
o = OP.parseOrder('사아이엔지 \n\n더블습식센서 황백 10미터   50개\nSV11  외출  X    50\n\n대신화물 \n센서는 다른 곳에서 직송할거에요');
ok(o.carrier === '대신' && o.mode === '화물' && o.shipRaw === '대신화물' && o.items[1].name === 'SV11 외출' && /직송/.test(o.memo), '대신화물 + 메모 줄');
o = OP.parseOrder('자차코퍼레이션\nSTF-7S 1개\n김철수\n010-0000-8453\n경상북도 상주시 가나마루1길 17-40 주택\n부재 시 문 앞에 놓아주세요.');
ok(o.recv === '김철수' && o.msg === '부재 시 문 앞에 놓아주세요.' && !o.carrier && /주택$/.test(o.addr), '이름 줄 + 전화 줄, 배송 메시지는 주소에 안 붙음');
o = OP.parseOrder('카타전기\nSTT-2.6  30\n경동화물\n원주 우산 692 지점\n내일 출고', { today: '2026-11-17' });
ok(o.carrier === '경동' && o.branch === '원주 우산 692 지점' && o.due === '2026-11-18' && o.shipRaw === '경동화물', '경동 + 지점 + 내일');
o = OP.parseOrder('파하종합상사 \nSV7  X   100개\n직접수령해 가셨습니다');
ok(o.carrier === '방문' && o.shipRaw === '직접수령', '직접수령');
o = OP.parseOrder('천지상사 \n보내는분 하늘무역으로 032-000-7106\n\nSTF-7S  X  10\n\n받는분 이몽룡\n010-0000-4827\n서산 고북면 고북1로 343-22 신우\n택배선불 청구');
ok(o.sender === '하늘무역' && o.senderPhone === '032-000-7106' && o.recv === '이몽룡' && o.phone === '010-0000-4827', '보내는분·받는분 줄');
ok(!OP.parseOrder('택배 30건\n반품 1건').isOrder && !OP.parseOrder('사진 3장').isOrder && !OP.parseOrder('네').isOrder, '발주가 아닌 메시지');
let ms = OP.splitMessages('2026년 11월 17일 오전 9:49, 홍길동 : 가나상사 \nSV5 X  29개\n2026년 11월 17일 오전 9:58, 홍길동 : 대신화물\n\n2026년 11월 17일 오후 1:10\n2026년 11월 17일 오후 1:10, 김영희 : 네');
ok(ms.length === 3 && ms[0].who === '홍길동' && ms[0].time === '09:49' && ms[2].time === '13:10' && ms[0].body === '가나상사 \nSV5 X  29개', '폰 내보내기 형식 나누기');
ms = OP.splitMessages('--------------- 2026년 11월 17일 화요일 ---------------\n[홍길동] [오전 11:06] 가나상사\nH10 X 6\n택배\n[김영희] [오후 12:04] 다라상사\nSV7 O 5');
ok(ms.length === 2 && ms[0].date === '2026-11-17' && ms[1].time === '12:04' && /택배$/.test(ms[0].body), 'PC 카톡 복사 형식 나누기');
ok(OP.splitMessages('가나상사\nSV7 X 5').length === 1, '형식 없는 글은 1건');
const custs = [{ name: '(경기 광주)가나난방', addr: 'A' }, { name: '(경기 광주)가나난방', addr: 'B' }, { name: '다라테크', addr: 'C' }, { name: '광주 다라보일러상사', addr: 'D' }];
ok(OP.findCust(custs, '가나난방').length === 2 && OP.findCust(custs, '다라테크')[0].addr === 'C' && OP.findCust(custs, '없는곳').length === 0, '거래처 찾기 (지역 표시 무시, 같은 이름 여러 주소)');
o = OP.parseOrder('다라테크 몰딩센서 2M 1000개\n금일 경동택배 출고', { custs });
ok(o.cust === '다라테크' && o.items[0].name === '몰딩센서 2M' && o.carrier === '경동', '거래처+품목이 한 줄');

console.log('1-2) v4: 옵션 줄 펼치기·배송 메시지·학습');
const its = o => o.items.map(i => [i.name, i.sensor, i.qty, i.note].join('|'));
o = OP.parseOrder('가나코퍼레이션\nH300WF\n색상:화이트,종류:조절기+온도센서 2개\n홍길동\n010-0000-1172\n경기도 안산시 상록구 가나물길 26-5\n(양상동) 다라시스템');
eq(its(o), ['H300WF|X|2|화이트', '온도센서||2|'], '모델 줄 + "색상:화이트,종류:조절기+온도센서 2개" → H300WF 2 · 온도센서 2 (둘 다 주문 수량)');
ok(/다라시스템$/.test(o.addr) && !o.msg && !o.memo, '  주소 다음 줄 상세주소는 주소에');
o = OP.parseOrder('가나코퍼레이션\n\nSV7\n조절기+온도센서+파워코드 2개\n김가나\n0502-0000-9714\n충청남도 천안시 동남구 병천면 가나길 113-1\n직접 받고 부재 시 문 앞');
eq(its(o), ['SV7|X|2|', '온도센서||2|', '파워코드||2|'], '조절기+온도센서+파워코드 → 품목 3줄');
ok(o.msg === '직접 받고 부재 시 문 앞', '  배송 요청은 배송 메시지로');
o = OP.parseOrder('가나코퍼레이션\n\nH200WF\n실버 조절기만 1개\n이가나\n0502-0000-4934\n경기도 시흥시 가나섬1로 4 다라프라자 6층\n마바 프론트 ( 정왕동 )\n물건 프론트 안쪽으로 넣어주시고\n던지지마세요 파손시 책임물어 바로 환불조치합니다');
eq(its(o), ['H200WF|X|1|실버'], '실버 조절기만 → H200WF 센서 X, 메모 실버');
ok(/정왕동 \)$/.test(o.addr) && o.msg === '물건 프론트 안쪽으로 넣어주시고 던지지마세요 파손시 책임물어 바로 환불조치합니다' && !o.memo, '주소 뒤 부탁 문장 여러 줄 → 배송 메시지 (주소·적요에 안 붙음)');
o = OP.parseOrder('라마썬\n\nH5R 실버 (리모컨포함)-1\n몰딩센서2M  2개\n박가나 / 010-0000-0978\n경기도 안산시 단원구 가나로 325 6층');
eq(its(o), ['H5R||1|실버', '리모컨||1|', '몰딩센서2M||2|'], '"H5R 실버 (리모컨포함)-1" → H5R 1 · 리모컨 1 (메모 실버)');
eq(its(OP.parseOrder('가나\nSV7 리모컨없음 조절기+온도센서 5')), ['SV7|X|5|리모컨 없음', '온도센서||5|'], '"리모컨없음"은 품목이 아니라 메모');
eq(its(OP.parseOrder('가나\nSTF-7L 리모컨 없음 X 3 (무센서)')), ['STF-7L|X|3|리모컨 없음'], '"리모컨 없음"(띄어쓰기)도 메모');
eq(its(OP.parseOrder('가나\nH200WF실버 O 10')), ['H200WF|O|10|실버'], '모델명에 붙은 색상 (H200WF실버) — 모델명이 잘리지 않음');
eq(its(OP.parseOrder('가나\nSV7 C485 조절기만 X 6')), ['SV7 C485|X|6|'], 'C485 같은 규격은 품목명에 남음');
eq(its(OP.parseOrder('가나\nH10    7단계    X    6  스티커있음')), ['H10 7단계|X|6|스티커있음'], '옵션 단어 없는 일반 발주는 그대로');
eq(its(OP.parseOrder('가나\nsv7 조절기 20개 (서산 가까운지점으로 보내주세요)')), ['sv7||20|(서산 가까운지점으로 보내주세요)'], '괄호 속 일반 메모는 쪼개지 않음');
eq(its(OP.parseOrder('가나\nH200WF+ X 1개')), ['H200WF+|X|1|'], 'H200WF+ 모델명 그대로');
o = OP.parseOrder('가나\nH300WF\n종류:조절기+진동모듈 2개');
ok(o.items.length === 1 && o.items[0].note === '진동모듈' && JSON.stringify(o.items[0].ask) === '["진동모듈"]', '처음 보는 옵션(진동모듈) → 메모에 두고 물어보기 표시');
const learn = [{ kind: 'opt', from: '진동모듈', to: 'item' }, { kind: 'name', cust: '가나', from: '온도센서', to: '몰딩센서 2M' }];
o = OP.parseOrder('가나\nH300WF\n종류:조절기+온도센서+진동모듈 2개', { learn });
eq(its(o), ['H300WF|X|2|', '몰딩센서 2M||2|', '진동모듈||2|'], '학습 적용: 진동모듈 → 품목, (가나) 온도센서 → 몰딩센서 2M');
eq(its(OP.parseOrder('다라\nH300WF\n종류:조절기+온도센서 1개', { learn })), ['H300WF|X|1|', '온도센서||1|'], '품목명 학습은 그 거래처에만');
o = OP.parseOrder('가나상사\nH5-W X 10\n카다로그 동봉\n신제품 카다로그도 넣어주세요\n택배선불');
ok(!o.msg && /카다로그도 넣어주세요/.test(o.memo), '포장 지시(카다로그 넣어주세요)는 적요에 남음');
o = OP.parseOrder('가나전기 직송건\nSV3K 2개 김가나님\n0504 0000 8331\n강원도 강릉시 가나로2874번길35 안내데스크\n택배로 보내주세요');
ok(!o.msg && o.carrier === 'CJ', '"택배로 보내주세요"는 배송방법');
o = OP.parseOrder('가나썬\n이가나 / 010-0000-5824\n경북 구미시 가나 9길 15-2 203호\n1층 택배실에 놓아주세요\nH7-1(무센서)');
ok(o.msg === '1층 택배실에 놓아주세요', '"택배실에 놓아주세요"는 배송 메시지');
console.log('2) 박스 추천');
const hist = [['CJ', 'a', 'SV7  X  50', 1, '대', 0], ['CJ', 'b', 'SV7  X  10', 1, '소', 0], ['CJ', 'c', 'SV7  X  2', 1, '극소', 0], ['CJ', 'd', 'STT-1.3DE      60/\nSTT-2.6DE      60', 4, '대', 0], ['CJ', 'd', 'STT-1.3DE      60/\nSTT-2.6DE      60', 1, '중', 0], ['경동', 'e', 'H7 X 50', 1, '소', 5000]];
const M = OP.buildRec(hist);
eq(OP.suggest(M, [{ name: 'STT-1.3DE', qty: 60 }, { name: 'STT-2.6DE', qty: 60 }], 'CJ').box, [{ k: '대', b: 4 }, { k: '중', b: 1 }], '같은 주문 기록 → 그대로 (대4 + 중1)');
eq(OP.suggest(M, [{ name: 'SV7', qty: 100 }], 'CJ').box, [{ k: '대', b: 2 }], 'SV7 100 → 대 2');
eq(OP.suggest(M, [{ name: 'SV7', qty: 8 }], 'CJ').box, [{ k: '소', b: 1 }], 'SV7 8 → 소 1');
eq(OP.suggest(M, [{ name: 'H7', qty: 50 }], '경동').box, [{ k: '소', b: 1, f: 5000 }], '경동 운임도 같이');
ok(OP.suggest(M, [{ name: '처음보는것', qty: 3 }], 'CJ') === null, '기록 없으면 추천 안 함');
// v25: 확실·추정·참고 + 생산이 고친 실제 박스 + 맞힘률 시험
ok(OP.suggest(M, [{ name: 'STT-1.3DE', qty: 60 }, { name: 'STT-2.6DE', qty: 60 }], 'CJ').lv === '확실', '같은 주문 기록 = 확실');
let sg = OP.suggest(M, [{ name: 'STT-1.3DE', qty: 55 }, { name: 'STT-2.6DE', qty: 66 }], 'CJ');
ok(sg.lv === '추정' && /±20%/.test(sg.how) && OP.boxSig(sg.box) === '대4 중1', '품목 같고 수량 ±20% → 비슷한 주문 (추정)');
ok(OP.suggest(M, [{ name: 'SV7', qty: 100 }], 'CJ').lv === '추정', '품목별 계산 = 추정');
sg = OP.suggest(M, [{ name: '처음보는것', qty: 3 }], 'CJ', 'b');
ok(sg && sg.lv === '참고' && OP.boxSig(sg.box) === '소1', '기록 없는 품목 → 이 거래처 지난번 박스 (참고)');
sg = OP.suggest(M, [{ name: 'SV7', qty: 50, note: '한박스포장' }], 'CJ');
ok(sg.lv === '참고' && /포장 지시/.test(sg.how), '포장 지시가 있으면 참고로 낮춤');
const M2 = OP.buildRec(hist, [['CJ', 'd', [{ name: 'STT-1.3DE', qty: 60 }, { name: 'STT-2.6DE', qty: 60 }], [{ k: '대', b: 5 }]]]);
eq(OP.suggest(M2, [{ name: 'STT-1.3DE', qty: 60 }, { name: 'STT-2.6DE', qty: 60 }], 'CJ').box, [{ k: '대', b: 5 }], '생산이 고친 실제 박스가 옛 기록보다 우선');
eq(OP.boxLabel([{ k: '대', b: 4 }, { k: '중', b: 1 }, { k: '대', b: 1 }]), '대 5박스 · 중 1박스', '박스 글: 같은 크기 합침');
const th = []; for (let n = 0; n < 30; n++) th.push(['CJ', 'x' + n, 'SV7 X ' + (n % 3 ? 50 : 10), 1, n % 3 ? '대' : '소', 0]);
const RT = OP.recTest(th); ok(RT.n === 6 && RT.by['확실'].n === 6 && RT.by['확실'].ok === 6, '맞힘률 시험: 뒤 20%를 앞 80%로 맞힘');

console.log('3) 엑셀 양식');
const def = { name: '써브텍', phone: '02-0000-0000', addr: '경기도 포천시' };
const A = { id: 'A', cust: '가나상사', due: '2026-11-17', items: [{ name: 'STT-1.3DE', sensor: '', qty: 60, unit: '', note: '' }, { name: 'H7', sensor: 'X', qty: 100, unit: '', note: '스티커 있음' }, { name: '파워코드 2C', sensor: '', qty: 50, unit: '개', note: '' }], memo: '', recv: '', phone: '042-000-7728', phone2: '', addr: '대전광역시 대덕구 대전로 1', ship: '택배선불', carrier: 'CJ', pay: '선불', box: [{ k: '대', b: 4 }, { k: '중', b: 1 }], stmt: 'O', tax: '월말발행' };
const B = { id: 'B', cust: '자차코퍼레이션', due: '준비되면', items: [{ name: 'STF-7S', sensor: '', qty: 1, unit: '개', note: '' }], memo: '직송건', recv: '김철수', phone: '010-0000-8453', addr: '(37100) 경상북도 상주시 가나길 1', msg: '문 앞', sender: '자차코퍼레이션', senderPhone: '010-0000-8108', senderAddr: '대전 유성구', ship: '택배선불 청구', carrier: 'CJ', pay: '선불', branch: '상주영업소', mode: '화물', box: [{ k: '극소', b: 1, f: 4000 }] };
let x = OUT.cj([A, B], def, '2026-11-17');
ok(x.rows.length === 3 && x.rows[0][0] === '써브텍' && x.rows[0][4] === '가나상사' && x.rows[0][9] === 4 && x.rows[0][10] === '대' && x.rows[1][10] === '중' && x.rows[0][12] === '신용', 'CJ: 박스 크기마다 한 줄, 운임구분 신용');
ok(x.rows[2][0] === '자차코퍼레이션' && x.rows[2][3] === '대전 유성구' && x.rows[2][4] === '김철수' && x.rows[2][13] === '문 앞/김철수', 'CJ: 직송은 보내는분=거래처, 배송메세지 "메시지/이름"');
eq(x.sheets[0].rows[0].map(c => c.v), ['보내는분성명', '보내는분전화번호', '보내는분기타연락처', '보내는분주소(전체, 분할)', '받는분성명', '받는분전화번호', '받는분기타연락처', '받는분주소(전체, 분할)', '품목명', '박스수량', '박스타입', '기본운임', '운임구분', '배송메세지1'], 'CJ 머리줄 = 원래 양식');
ok(x.rows[0][8] === 'STT-1.3DE    60/\nH7    X    100/\n파워코드 2C    50개' && x.hist.length === 3 && x.hist[0][1] === 'CJ', 'CJ 품목명 줄바꿈 표기 + 송장기록');
x = OUT.kd([B], def, '2026-11-17');
ok(x.sheets[0].rows[0].length === 26 && x.rows[0][7] === '37100' && x.rows[0][3] === '경상북도 상주시 가나길 1' && x.rows[0][8] === '상주영업소' && x.rows[0][11] === '선불' && x.rows[0][20] === 4000 && x.rows[0][25] === '김철수', '경동: 26열, 우편번호 분리, 영업소, 운임, 메모는 이름만 (크기 안 씀)');
x = OUT.ds([A, B], def, '2026-11-17');
ok(x.sheets[0].name === '11월 17일' && x.sheets[0].rows[2][0].v === '발화주 :써브텍,02-0000-0000' && x.sheets[0].rows.some(r => r[0] && r[0].v === '발화주 :자차코퍼레이션,010-0000-8108') && x.rows[2][0] === '상주영업소' && x.rows[2][7] === '현불' && x.rows[2][10] === 4000, '대신: 날짜 탭, 발화주별 표, 도착지=영업소, 현불, 총운임');
const rep = OUT.report({ date: '2026-11-17', shipped: [A], pending: [B] }, OP.isAcc), RR = rep.sheets[0].rows;
ok(RR[0][0].v === '2026/11/17-출고현황' && RR[1].map(c => c.v).join('|') === 'no.|일자-No.|거래처명|품목명[규격]|센서|수량|적요|받는분|배송방법|거래명세서|계산서 발행 여부', '출하서: 제목·머리줄 = 원래 양식');
ok(RR[2][0].v === 1 && RR[2][1].v === '11월 17일' && RR[2][5].v === 60 && RR[3][6].v === '스티커 있음' && RR[4][5].v === '50개' && RR[5][0].v === '합계' && RR[5][5].v === 160, '출하서: 번호·일자·수량, 부자재는 "50개"로 쓰고 합계에서 제외');
ok(RR[6][1].v === '준비되면' && RR[6][0].v === '' && RR[6][7].v === '김철수 / 010-0000-8453 (37100) 경상북도 상주시 가나길 1' && RR[7][0].v === '출고 대기 합계', '출하서: 아래쪽 = 못 나간 주문(대기)');
ok(rep.sheets[0].merges.some(m => m.join() === '2,2,4,2') && rep.sheets[0].merges.some(m => m.join() === '0,0,0,10'), '출하서: 여러 품목이면 거래처 칸 병합');
{ // v14: 같은 거래처 직송 여러 건 → 한 번호, 적요 "직송 1 / 문 앞", 받는분·배송방법은 주문마다 / 대기는 출고 예정 순서
  const Y = (n, recv, msg) => ({ cust: '자차코퍼레이션', items: [{ name: 'STF-7S', sensor: '', qty: n, unit: '개', note: '' }], recv, phone: '010-0000-000' + n, addr: '서울 ' + recv, own: true, msg, ship: '택배선불 청구', stmt: 'O', tax: 'O', sender: '자차코퍼레이션' });
  const g = OUT.report({ date: '2026-11-18', shipped: [Y(1, '김가', '문 앞'), A, Y(2, '이나', '')], pending: [Object.assign({}, B, { due: '준비되면' }), Object.assign({}, B, { cust: '다라', due: '2026-11-20' }), Object.assign({}, B, { cust: '라마', due: '2026-11-19' })] }, OP.isAcc).sheets[0], Rw = g.rows;
  ok(Rw[2][0].v === 1 && Rw[2][2].v === '자차코퍼레이션' && Rw[2][6].v === '직송 1 / 문 앞' && Rw[3][0].v === '' && Rw[3][2].v === '' && Rw[3][6].v === '직송 2' && /이나/.test(Rw[3][7].v) && Rw[4][0].v === 2 && Rw[4][2].v === '가나상사', '같은 거래처 직송 2건 → 1번 한 칸에 직송 1·2 (받는분은 각각), 다음 거래처는 2번');
  ok(g.merges.some(m => m.join() === '2,2,3,2') && g.merges.some(m => m.join() === '2,0,3,0'), '거래처·번호 칸은 묶음 전체 병합');
  const pend = Rw.slice(Rw.findIndex(r => r[0].v === '합계') + 1, -1).map(r => r[1].v).filter(Boolean);
  eq(pend, ['11월 19일', '11월 20일', '준비되면'], '출고 대기는 예정일 순서 (날짜 없는 것은 뒤)'); }

(async () => {
  console.log('4) 엑셀 만들기 → 다시 읽기');
  const bytes = XL.build(rep.sheets.concat(OUT.cj([A, B], def, '2026-11-17').sheets));
  const R = await XL.read(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
  ok(Object.keys(R).join() === '11월 17일,건별출력' && R['11월 17일'][2][2] === '가나상사' && R['11월 17일'][2][5] === 60 && R['건별출력'][1][8] === 'STT-1.3DE    60/\nH7    X    100/\n파워코드 2C    50개', '만든 엑셀을 다시 읽으면 같은 값');
  const imp = OUT.importBook({ '매출처 주소록': [['거래처 주소록'], ['No'], [], [1, '(가나)다라난방', '010-0000-9225', '', '강원도 강릉시 교동 1'], ['', '(가나)다라난방', '', '', '경동: 강릉교동9']],
    '송장출력건': [['01월 02일'], [], ['써브텍', '02', '', '주소', '가나상사', '042', '', '대전', 'SV7  X  50', 1, '대', '', '신용', '가나상사']],
    '발송기록': [KDH(), ['', '', '마바전기', '충북 청주시 가나로 15', '', '', '', '28481', '청주가나648영업소', '043-000-4000', '', '착불', 'SV7 X 20', 1, '박스', 10, 10, 10, 10, 50, 5000, 100, '', '', '', '마바전기/소']],
    '11월 13일': [['11월 13일'], [], ['발화주 :써브텍,02'], ['도착지', '수화주전화', '수화주명', '품명', '소/대 구분', '포장방법', '수량', '현/착불', '운임', '운송방법', '총운임'], ['인천가나지점', '010-0000-5097', '사아코리아', 'SV7 X  30개', '소', '박스', 1, '현불', 5000, '화물', 5000]] }, def);
  function KDH() { return ['보내는분']; }
  ok(imp.custs.length === 4 && imp.custs[1].kd === '강릉교동9' && imp.custs[2].kd === '청주가나648영업소' && imp.custs[3].ds === '인천가나지점' && imp.hist.length === 3 && imp.hist[1][5] === '소' && imp.hist[1][6] === 5000 && imp.hist[2][1] === '대신', '옛 엑셀 가져오기: 주소록·영업소·송장기록');

  console.log('4-2) v16: 옛 출고현황 읽기 (출하서 엑셀 → 주문)');
  { global.OP = OP;
    const Y = (n, recv, msg) => ({ cust: '자차코퍼레이션', items: [{ name: 'STF-7S', sensor: 'X', qty: n, unit: '', note: '' }], recv, phone: '010-0000-100' + n, addr: '서울 강서구 가나로 ' + n, own: true, msg, ship: '택배선불 청구', stmt: 'O', tax: '월말발행', sender: '자차코퍼레이션' });
    const snap = { date: '2026-11-18', shipped: [Y(1, '김가', '문 앞'), A, Y(2, '이나', '')], pending: [Object.assign({}, B, { cust: '다라', due: '2026-11-19', items: [{ name: '리모컨', sensor: '', qty: 1, unit: '개', note: '' }], ship: '택배선불' }), Object.assign({}, B, { cust: '라마', due: '입고되면', ship: '대신화물 선불', items: [{ name: 'SV11 외출', sensor: 'X', qty: 50, unit: '', note: '' }] })] };
    const by = XL.build(OUT.report(snap, OP.isAcc).sheets), Rr = await XL.read(by.buffer.slice(by.byteOffset, by.byteOffset + by.byteLength));
    const dd = OUT.importShipping(Rr), d0 = dd[0];
    ok(dd.length === 1 && d0.date === '2026-11-18' && d0.shipped.length === 3 && d0.pending.length === 2, '출하서 탭 1개 → 출고 3건 · 대기 2건');
    const [y1, y2, a1] = d0.shipped;   // 출하서에서 같은 거래처끼리 붙어 있음
    ok(y1.cust === '자차코퍼레이션' && y1.recv === '김가' && y1.phone === '010-0000-1001' && /가나로 1/.test(y1.addr) && y1.items[0].qty === 1 && y1.items[0].sensor === 'X' && y1.st === '출고완료' && y1.shipped === '2026-11-18' && y1.stmt === 'O' && y1.tax === '월말발행', '같은 거래처 직송 1: 받는분·전화·주소·명세서·계산서');
    ok(y2.cust === '자차코퍼레이션' && y2.recv === '이나' && a1.cust === '가나상사' && a1.items.length === 3 && a1.items[2].qty === 50 && a1.items[2].unit === '개' && a1.items[1].note === '스티커 있음', '직송 2는 따로, 여러 품목 주문은 하나로 (50개·품목 메모)');
    ok(d0.pending[0].cust === '다라' && d0.pending[0].due === '2026-11-19' && d0.pending[0].st === '대기' && d0.pending[1].due === '입고되면' && d0.pending[1].carrier === '대신', '대기: 날짜는 예정일로, "입고되면" 같은 글자는 그대로');
  }
  console.log('5) 서버 (가짜 시트)');
  const makeGas = require('./fake-gas.js');
  const master = [['품목ID', '품명', '분류'], ['SV7||기판', 'SV7', '기판'], ['SV7||완포', 'SV7', '완포'], ['H7||완포', 'H7', '완포']], log = [['일시', '품목ID'], ['x', 'SV7||기판']];
  const gas = makeGas({ '품목마스터': master, '거래로그': log }), keep = JSON.stringify([master, log]);
  const ctx = Object.assign({ console }, gas); vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(D, 'Code.gs'), 'utf8'), ctx);
  const api = (fn, arg, pin) => JSON.parse(JSON.stringify(vm.runInContext('api', ctx)(pin || '', fn, arg)));
  let b = api('boot');
  eq(b.items, ['SV7', 'H7'], 'boot: 품목마스터 품명(중복 없이) 읽기');
  ok(b.orders.length === 0 && b.sender.name === '써브텍' && ['주문', '주문_거래처', '주문_송장기록', '주문_설정'].every(t => gas.__tabs[t]), 'boot: 주문용 탭을 스스로 만듦');
  let s = api('saveOrders', { orders: [Object.assign({}, A, { id: undefined, box: [] }), Object.assign({}, B, { id: undefined })] });
  ok(s.orders.length === 2 && /^O\d{6}-\d{6}-1$/.test(s.orders[0].id) && s.orders[0].st === '대기' && gas.__tabs['주문'].length === 3 && gas.__tabs['주문'][1][5] === 'STT-1.3DE 60 / H7 X 100 (스티커 있음) / 파워코드 2C 50개', '주문 저장: ID·상태, 품목 칸은 읽기 쉬운 글');
  ok(s.custs.some(c => c.name === '가나상사' && c.ship === '택배선불' && c.tax === '월말발행') && s.custs.some(c => c.name === '자차코퍼레이션' && c.sender === '자차코퍼레이션' && !c.addr), '거래처 기본값 기억 (배송방법·계산서·보내는분), 주소는 자동으로 안 바꿈');
  const [ia, ib] = s.orders.map(o => o.id);
  s = api('saveOrders', { orders: [Object.assign({}, s.orders[0], { memo: '급함' })] });
  ok(gas.__tabs['주문'].length === 3 && gas.__tabs['주문'][1][6] === '급함', '주문 고치기: 줄이 늘지 않고 그 줄만 바뀜');
  throws(() => api('saveOrders', { orders: [{ cust: 'x', items: [] }] }), '품목 없는 주문 거절');
  throws(() => api('saveOrders', { orders: [Object.assign({}, A, { id: 'NOPE' })] }), '없는 주문 ID 거절');
  s = api('markPrinted', { ids: [ia], box: { [ia]: [{ k: '대', b: 4 }] }, hist: [['2026-11-17', 'CJ', '가나상사', 'x', 4, '대', '']] });
  ok(s.orders[0].printed && s.orders[0].box[0].b === 4 && gas.__tabs['주문_송장기록'].length === 2 && gas.__tabs['주문_송장기록'][1][7] === '앱', '송장 뽑음 표시 + 박스 저장 + 송장기록');
  throws(() => api('setStatus', { ids: [ia], st: '이상한값' }), '잘못된 상태 거절');
  throws(() => api('setStatus', { ids: [ia, 'NOPE'], st: '취소' }), '없는 ID가 섞이면 아무것도 안 바꿈');
  ok(api('boot').orders.every(o => o.st === '대기'), '  (위 실패 뒤에도 둘 다 대기 그대로)');
  s = api('closeDay', { date: '2026-11-17', shippedIds: [ia] });
  ok(s.orders[0].st === '출고완료' && s.orders[0].shipped === '2026-11-17' && s.report.shipped.length === 1 && s.report.pending.length === 1 && s.report.pending[0].id === ib, '하루 마감: 나간 것 출고완료, 못 나간 것은 대기로 기록');
  api('closeDay', { date: '2026-11-17', shippedIds: [] });
  ok(gas.__tabs['주문_출하기록'].length === 2 && api('reports').list[0].shipped === 1 && api('report', { date: '2026-11-17' }).report.shipped[0].cust === '가나상사', '같은 날 다시 마감하면 그 날짜 줄만 갱신, 지난 출하서 다시 받기');
  throws(() => api('report', { date: '2020-01-01' }), '없는 날짜');
  s = api('setStatus', { ids: [ia], st: '대기' }); ok(s.orders[0].st === '대기' && s.orders[0].shipped === '', '대기로 되돌리기');
  s = api('custImport', { rows: imp.custs.concat(imp.custs) });
  ok(s.added === 3 && s.custs.filter(c => c.name === '(가나)다라난방').length === 1 && s.custs.find(c => c.name === '(가나)다라난방').kd === '강릉교동9', '주소록 가져오기: 겹치는 줄 건너뜀, 영업소는 같은 이름에 채움');
  ok(api('custImport', { rows: imp.custs }).added === 0, '같은 파일 다시 넣어도 안 늘어남');
  ok(api('histImport', { rows: imp.hist }).added === 3 && api('histImport', { rows: imp.hist }).added === 0 && api('recData').hist.length === 4, '송장기록 가져오기: 겹치지 않게');
  s = api('custSave', { row: 0, cust: { name: '새거래처', addr: '서울' } }); ok(s.custs.some(c => c.name === '새거래처'), '거래처 추가');
  api('setPin', { pin: '1234' });
  ok(api('boot').needPin === true && api('boot', {}, '0000').needPin === true && api('boot', {}, '1234').orders.length === 2, '암호를 켜면 암호 없이는 아무것도 못 봄');
  api('setPin', { pin: '' }, '1234'); ok(!api('boot').needPin, '암호 끄기');
  ok(JSON.stringify([master, log]) === keep, '품목마스터·거래로그는 한 글자도 안 바뀜');
  throws(() => vm.runInContext('sheet_', ctx)('거래로그', ['x']), '주문용 탭이 아니면 쓰기용으로 열 수 없음');
  ok(!/getSheetByName\('거래로그'\)|getSheetByName\("거래로그"\)/.test(fs.readFileSync(path.join(D, 'Code.gs'), 'utf8')), 'Code.gs 는 거래로그 탭을 부르지 않음');

  console.log('6) v2: 출고 기록·삭제');
  { const ids = api('boot').orders.map(o => o.id), x = api('saveOrders', { orders: [Object.assign({}, B, { id: undefined }), Object.assign({}, B, { id: undefined })] }).orders.map(o => o.id), all = ids.concat(x);
    ok(new Set(all).size === all.length, '같은 초에 여러 번 저장해도 주문 ID가 겹치지 않음 (v2에서 고친 버그)');
    api('deleteOrders', { ids: x }); }
  { const base = Object.assign({}, A, { id: undefined, box: [], memo: '급함', items: [{ name: 'STT-2.6', sensor: '', qty: 120, unit: '', note: '' }, { name: 'H7', sensor: 'X', qty: 50, unit: '', note: '스티커 있음' }] });
    const o1 = api('saveOrders', { orders: [base] }).orders[0], n0 = gas.__tabs['주문'].length;
    let r = api('shipOrder', { id: o1.id, date: '2026-11-17', lines: [{ k: 0, qty: 60, why: '자재부족' }] });
    const [d1, rest] = r.orders;
    ok(d1.st === '출고완료' && d1.shipped === '2026-11-17' && d1.items[0].qty === 60 && d1.items[0].ord === 120 && d1.items[0].why === '자재부족' && d1.items[1].qty === 50 && !d1.items[1].ord, '일부 출고: 나간 수량·주문 수량·사유 기록, 다 나간 품목은 그대로');
    ok(rest && rest.st === '대기' && rest.id === o1.id + '-r1' && rest.parent === o1.id && rest.items.length === 1 && rest.items[0].qty === 60 && rest.due === '준비되면' && /^잔량 \(자재부족\) \/ 급함$/.test(rest.memo) && gas.__tabs['주문'].length === n0 + 1, '잔량 60 → 대기 주문(원주문 연결) 자동 생성');
    r = api('shipOrder', { id: rest.id, date: '2026-11-18', lines: [{ k: 0, qty: 20, why: '업체요청' }], rest: 'drop' });
    ok(r.orders.length === 1 && r.orders[0].items[0].qty === 20 && r.orders[0].items[0].ord === 60 && gas.__tabs['주문'].length === n0 + 1, '안 보냄: 잔량 주문을 만들지 않음');
    throws(() => api('shipOrder', { id: rest.id, date: '2026-11-18', lines: [] }), '이미 출고된 주문은 다시 출고 안 됨');
    const rep2 = OUT.report({ date: '2026-11-17', shipped: [d1], pending: [] }, OP.isAcc).sheets[0].rows;
    ok(rep2[2][5].v === 60 && rep2[2][6].v === '급함 / 주문 120 중 60 출고 (자재부족)' && rep2[3][6].v === '스티커 있음', '출하서 적요: "주문 120 중 60 출고 (자재부족)"');
    // 삭제·되살리기
    const before = gas.__tabs['주문'].length, keep2 = JSON.stringify(gas.__tabs['주문'][1]);
    throws(() => api('deleteOrders', { ids: [d1.id, 'NOPE'] }), '없는 ID가 섞이면 아무것도 안 지움');
    ok(gas.__tabs['주문'].length === before, '  (위 실패 뒤 줄 수 그대로)');
    api('deleteOrders', { ids: [d1.id, rest.id] });
    ok(gas.__tabs['주문'].length === before - 2 && !api('boot').orders.some(o => o.id === d1.id) && JSON.stringify(gas.__tabs['주문'][1]) === keep2, '삭제: 그 줄만 지워짐 (다른 주문 그대로)');
    const dl = api('deletedList').list;
    ok(dl.filter(x => x.id === d1.id || x.id === rest.id).length === 2 && dl.some(x => x.id === d1.id && /STT-2.6 60/.test(x.items)), '삭제기록 탭에 보관');
    api('restoreOrders', { ids: [d1.id] });
    const back = api('boot').orders.find(o => o.id === d1.id) || api('searchOld', { q: d1.cust }).orders.find(o => o.id === d1.id);   // 출고일이 21일 지나면 첫 화면엔 없음
    ok(back && back.items[0].ord === 120 && back.shipped === '2026-11-17' && !api('deletedList').list.some(x => x.id === d1.id) && api('deletedList').list.some(x => x.id === rest.id), '되살리기: 그대로 돌아오고 삭제기록에서 빠짐');
    { const t = api('saveOrders', { orders: [Object.assign({}, B, { id: undefined })] }).orders[0];
      ok(t.id !== rest.id && t.id !== d1.id, '지운 주문의 ID는 새 주문에 다시 쓰지 않음');
      gas.__tabs['주문_삭제기록'].push([vm.runInContext('now_', ctx)(), t.id, 'x', 'x', JSON.stringify(gas.__tabs['주문'].find(r => r[0] === t.id))]);
      const rb = api('restoreOrders', { ids: [t.id] }).orders[0];
      ok(rb.id === t.id + '-b1' && api('boot').orders.filter(o => o.id.indexOf(t.id) === 0).length === 2, '같은 ID가 이미 있으면 새 ID로 되살림 (사라지지 않음)');
      api('deleteOrders', { ids: [t.id, rb.id] }); }
    gas.__tabs['주문_삭제기록'].push(['2020-01-01 00:00:00', 'OLD', 'x', 'x', '[]']);
    ok(api('deletedList').list.every(x => x.id !== 'OLD'), '30일 지난 삭제기록은 자동으로 지움');
    ok(JSON.stringify([master, log]) === keep, '품목마스터·거래로그는 그대로 (v2 기능 뒤에도)');
  }

  console.log('7) v3: 하루 파일·월 파일·최근 주소');
  { const C1 = Object.assign({}, A, { id: undefined, box: [{ k: '대', b: 2 }], carrier: 'CJ', items: [{ name: 'SV7', sensor: 'X', qty: 50, unit: '', note: '' }, { name: '파워코드 2C', sensor: '', qty: 50, unit: '개', note: '' }] });
    const K1 = Object.assign({}, B, { id: undefined, carrier: '경동', ship: '경동택배선불', branch: '상주영업소', box: [{ k: '소', b: 1, f: 5000 }] });
    const J1 = Object.assign({}, A, { id: undefined, carrier: '직납', ship: '직납', box: [], items: [{ name: 'H10', sensor: 'X', qty: 300, unit: '', note: '' }] });
    const W1 = Object.assign({}, A, { id: undefined, carrier: '대신', ship: '대신화물', box: [], due: '준비되면', items: [{ name: 'SV11', sensor: 'O', qty: 10, unit: '', note: '' }] });
    const [c1, k1, j1, w1] = api('saveOrders', { orders: [C1, K1, J1, W1] }).orders;
    api('shipOrder', { id: j1.id, date: '2026-11-19', lines: [{ k: 0, qty: 200, why: '자재부족' }], rest: 'drop' });
    const snap = api('closeDay', { date: '2026-11-19', shippedIds: [c1.id, k1.id] }).report;
    ok(snap.shipped.length === 3 && snap.shipped.every(o => o.carrier && 'box' in o && 'own' in o) && snap.pending.some(o => o.id === w1.id), '마감 기록에 운송·박스·보내는분까지 남음 (하루 파일용)');
    const dayf = OUT.day(snap, def, OP.isAcc), names = dayf.sheets.map(x => x.name);
    eq(names, ['출하서', 'CJ', '경동', '직납·방문 등', '미출고'], '하루 파일 탭: 출하서·CJ·경동·직납·미출고 (그날 없는 대신 탭은 생략)');
    const cjS = dayf.sheets[1], kdS = dayf.sheets[2];
    ok(cjS.rows[0][0].v === '보내는분성명' && cjS.rows.length === 2 && cjS.rows[1][9].v === 2 && cjS.rows[1][10].v === '대', 'CJ 탭 = CJ 양식 그대로, 저장된 박스(대 2)');
    ok(kdS.rows[0].length === 26 && kdS.rows[1][8].v === '상주영업소' && kdS.rows[1][20].v === 5000, '경동 탭 = 경동 양식 그대로');
    ok(dayf.sheets[3].rows[1][2].v === 'H10' && dayf.sheets[3].rows[1][4].v === 200 && /주문 300 중 200 출고 \(자재부족\)/.test(dayf.sheets[3].rows[1][5].v), '직납 탭: 일부 출고 적요');
    ok(dayf.sheets[4].rows.some(r => r[1].v === '가나상사' && r[2].v === 'SV11'), '미출고 탭에 대기 주문');
    const R0 = dayf.sheets[0].rows, gana = R0.find(r => r[2].v === '가나상사' && r[3].v === 'SV7');
    ok(gana && /^가나상사 \/ 042-000-7728 대전광역시/.test(gana[7].v), '출하서 받는분 칸 (v17): 택배면 단골도 "거래처 / 전화 주소"');
    const jn = R0.find(r => r[2].v === '가나상사' && r[3].v === 'H10'); ok(!jn || jn[7].v === '', '  직납은 비움');
    // 월 파일
    api('shipOrder', { id: w1.id, date: '2026-11-20', lines: [] });
    const md2 = api('monthData', { month: '2026-11' });
    ok(md2.shipped.length >= 4 && md2.pending['2026-11-19'] && md2.pending['2026-11-19'].length >= 1, 'monthData: 그 달 출고 주문 + 마감한 날의 대기 목록');
    throws(() => api('monthData', { month: '11월' }), '달 형식 거절');
    const mf = OUT.month(md2, OP.isAcc), mn = mf.sheets.map(x => x.name);
    ok(mn[0] === '거래처별' && mn[1] === '품목별' && mn[2] === '출고목록' && mn[3] === '11월 20일' && mn[4] === '11월 19일' && mf.name === '2026년 11월_출고현황', '월 파일 탭: 거래처별·품목별·출고목록 + 날짜별 출하서(최근 날짜 먼저)');
    const cr = mf.sheets[0].rows, gRow = cr.find(r => r[0].v === '가나상사'), tot = cr[cr.length - 1];
    ok(gRow && gRow[3].v >= 260 && gRow[4].v >= 50 && tot[0].v === '합계', '거래처별: 제품 수량과 부자재 수량을 따로 합계');
    const ir = mf.sheets[1].rows; ok(ir.some(r => r[0].v === 'H10' && r[1].v === 'X' && r[2].v === 200), '품목별: 실제 나간 수량(200)으로 합계');
    ok(mf.sheets[2].rows.some(r => r[2].v === 'H10' && r[4].v === 200 && r[5].v === 300 && r[6].v === '자재부족'), '출고목록: 출고·주문 수량·사유');
    // 만든 파일이 엑셀로 열리는지 (다시 읽기)
    const by = XL.build(mf.sheets), RR = await XL.read(by.buffer.slice(by.byteOffset, by.byteOffset + by.byteLength));
    ok(Object.keys(RR).length === mf.sheets.length && RR['품목별'][0][0] === '품목명[규격]', '월 파일 엑셀 다시 읽기 OK');
    // 최근 주소
    const ah = api('boot').addrHist['자차코퍼레이션'];
    ok(Array.isArray(ah) && ah.length >= 1 && ah.length <= 5 && ah[0].recv === '김철수' && ah.every((x, i) => ah.findIndex(y => y.addr === x.addr && y.recv === x.recv && y.branch === x.branch) === i), 'boot: 거래처별 최근 받는 곳 (겹침 없이 최대 5개)');
    ok(OUT.report({ date: '2026-11-19', shipped: [{ cust: 'x', items: [], recv: '홍', phone: '010', addr: '서울' }], pending: [] }).sheets[0].rows[2][7].v === '홍 / 010 서울', '옛 마감 기록(own 없음)은 받는분 그대로 표시');
  }

  console.log('8) v4: 학습 저장');
  { let r = api('learnSave', { rows: [{ kind: 'opt', from: '진동모듈', to: 'item' }, { kind: 'name', cust: '가나', from: '온도센서', to: '몰딩센서 2M' }] });
    ok(r.learn.length === 2 && gas.__tabs['주문_학습'].length === 3, '학습 2건 저장 (주문_학습 탭)');
    r = api('learnSave', { rows: [{ kind: 'opt', from: '진동모듈', to: 'memo' }] });
    ok(r.learn.length === 2 && r.learn.find(x => x.from === '진동모듈').to === 'memo', '같은 것을 다시 고르면 덮어씀 (줄 안 늘어남)');
    throws(() => api('learnSave', { rows: [{ kind: 'x', from: 'a', to: 'b' }] }), '잘못된 학습 거절');
    ok(api('boot').learn.length === 2, 'boot 에 학습 목록');
    r = api('learnDelete', { rows: [{ kind: 'name', cust: '가나', from: '온도센서' }] });
    ok(r.learn.length === 1 && r.learn[0].kind === 'opt', '학습 지우기');
    ok(JSON.stringify([master, log]) === keep, '품목마스터·거래로그는 그대로 (v4 뒤에도)'); }

  console.log('9) v5: 생산 화면 (준비완료·송장부착·권한)');
  { const P = api('saveOrders', { orders: [Object.assign({}, B, { id: undefined, due: '2026-11-18' }), Object.assign({}, A, { id: undefined, carrier: '직납', ship: '직납', box: [] })] }).orders, [p1, p2] = P;
    let lb = api('lineBoot');
    const lo = lb.orders.find(o => o.id === p1.id);
    ok(lb.role === 'line' && lo && !('phone' in lo) && !('addr' in lo) && !('phone2' in lo) && !('senderPhone' in lo) && !('senderAddr' in lo) && ('raw' in lo) && !('msg' in lo) && lo.recv === '김철수' && lo.items.length, '생산 화면 데이터: 받는분 이름만, 전화·주소 칸은 안 보냄, 카톡 원문은 보냄 (v23 원문 보기)');
    ok(lb.orders.every(o => o.st === '대기') && lb.orders.every(o => 'box' in o && 'printed' in o), '생산 화면은 대기 주문만, 송장 출력·박스 수 포함 (운송별 건수용)');
    let r = api('lineMark', { id: p1.id, what: 'tagged', on: true, by: '홍길동' }).order;
    ok(r.tagged && r.ready && r.taggedBy === '홍길동' && r.readyBy === '홍길동', '송장부착을 누르면 준비완료도 같이');
    r = api('lineMark', { id: p1.id, what: 'ready', on: false, by: '홍길동' }).order;
    ok(!r.ready && !r.tagged, '준비완료를 취소하면 송장부착도 같이 취소');
    r = api('lineMark', { id: p1.id, what: 'ready', on: true, by: '김철수' }).order;
    ok(r.ready && !r.tagged && r.readyBy === '김철수', '준비완료만 (송장은 나중에)');
    throws(() => api('lineMark', { id: p1.id, what: 'x', on: true }), '잘못된 버튼 거절');
    // 사무실이 예전 화면으로 저장해도 생산 표시는 남음
    const stale = Object.assign({}, api('boot').orders.find(o => o.id === p1.id), { ready: '', readyBy: '', memo: '사무실이 고침' });
    api('saveOrders', { orders: [stale] });
    const after = api('boot').orders.find(o => o.id === p1.id);
    ok(after.memo === '사무실이 고침' && after.ready && after.readyBy === '김철수', '사무실 저장이 생산의 준비완료를 덮어쓰지 않음');
    // v25: 생산이 실제 박스 적기
    let bx = api('lineBox', { id: p1.id, box: [{ k: '대', b: 3 }, { k: '중', b: 1 }], by: '김철수' }).order;
    ok(bx.boxReal && bx.boxReal.box.length === 2 && bx.boxReal.by === '김철수' && bx.boxReal.at, '생산: 실제 박스 저장 (누가·언제)');
    api('saveOrders', { orders: [Object.assign({}, api('boot').orders.find(o => o.id === p1.id), { boxReal: null, memo: '또 고침' })] });
    ok(api('boot').orders.find(o => o.id === p1.id).boxReal.box[0].b === 3, '사무실 저장이 실제 박스를 지우지 않음');
    const rd = api('recData'); ok(rd.real.some(x => x[3].length === 2 && x[2].length), '박스 추천 재료에 실제 박스 포함');
    throws(() => api('lineBox', { id: p1.id, box: [{ k: '왕', b: 1 }], by: '김' }), '모르는 박스 크기 거절');
    ok(api('lineBox', { id: p1.id, box: [], by: '김' }).order.boxReal === null, '비우면 실제 박스 지움');
    // 권한
    api('setPin', { pin: '1111' }); api('setPin', { pin: '2222', kind: 'line' }, '1111');
    ok(api('boot', {}, '0000').needPin && api('lineBoot', {}, '0000').needPin, '암호가 틀리면 아무것도 못 봄');
    ok(api('lineBoot', {}, '2222').orders.length >= 2 && api('lineMark', { id: p2.id, what: 'tagged', on: true, by: '이' }, '2222').order.tagged, '생산 암호: 생산 화면 보기·버튼 됨');
    ok(api('lineBox', { id: p2.id, box: [{ k: '소', b: 2 }], by: '이' }, '2222').order.boxReal.box[0].b === 2, '생산 암호로 실제 박스 적기 됨');
    throws(() => api('boot', {}, '2222'), '생산 암호로 사무실 화면(boot) 거절');
    throws(() => api('saveOrders', { orders: [stale] }, '2222'), '생산 암호로 주문 수정 거절');
    throws(() => api('deleteOrders', { ids: [p1.id] }, '2222'), '생산 암호로 삭제 거절');
    throws(() => api('setPin', { pin: '' }, '2222'), '생산 암호로 암호 바꾸기 거절');
    const bo = api('boot', {}, '1111'); ok(bo.pinOn === true && bo.linePinOn === true && bo.role === 'office', '사무실 암호: 모든 기능 + 암호 상태 표시');
    ok(api('lineBoot', {}, '1111').orders.length >= 2, '사무실 암호로도 생산 화면 열림');
    api('setPin', { pin: '', kind: 'line' }, '1111'); api('setPin', { pin: '' }, '1111');
    ok(!api('boot').needPin, '암호 끄기');
    api('shipOrder', { id: p2.id, date: '2026-11-18', lines: [] });
    throws(() => api('lineMark', { id: p2.id, what: 'ready', on: true, by: '이' }), '출고완료된 주문은 생산 버튼 안 됨');
    api('deleteOrders', { ids: [p1.id, p2.id] });
    ok(JSON.stringify([master, log]) === keep, '품목마스터·거래로그는 그대로 (v5 뒤에도)'); }

  console.log('10) v13: 오래된 주문 찾기');
  { const o9 = api('saveOrders', { orders: [Object.assign({}, A, { id: undefined, cust: '옛날보일러', box: [] })] }).orders[0];
    api('shipOrder', { id: o9.id, date: '2026-09-01', lines: [] });
    ok(!api('boot').orders.some(o => o.id === o9.id), '21일보다 전에 끝난 주문은 처음 화면에 안 옴');
    const r = api('searchOld', { q: '옛날 STT' });
    ok(r.orders.length === 1 && r.orders[0].id === o9.id && r.more === false, '오래된 주문 찾기: 낱말 모두 들어간 것 (옛날 + STT)');
    ok(api('searchOld', { q: '옛날 없는말' }).orders.length === 0 && api('searchOld', { q: '가나상사' }).orders.every(o => o.id !== o9.id), '안 맞으면 안 나옴 · 화면에 이미 있는 주문은 빼고');
    throws(() => api('searchOld', { q: ' ' }), '빈 검색 거절');
    api('deleteOrders', { ids: [o9.id] }); }

  console.log('11) v14: 예정일 한꺼번에 바꾸기');
  { const [q1, q2] = api('saveOrders', { orders: [Object.assign({}, B, { id: undefined }), Object.assign({}, B, { id: undefined })] }).orders;
    const r = api('setDue', { ids: [q1.id, q2.id], due: '2026-11-25' });
    ok(r.orders.length === 2 && r.orders.every(o => o.due === '2026-11-25'), '여러 건 출고 예정 한 번에 바꾸기');
    ok(api('setDue', { ids: [q1.id], due: '준비되면' }).orders[0].due === '준비되면', '"준비되면"으로도');
    throws(() => api('setDue', { ids: [q1.id], due: '' }), '빈 예정일 거절');
    throws(() => api('setDue', { ids: [q1.id, 'NOPE'], due: '2026-11-26' }), '없는 주문이 섞이면 아무것도 안 바꿈');
    ok(api('boot').orders.find(o => o.id === q2.id).due === '2026-11-25', '  (위 실패 뒤 그대로)');
    api('deleteOrders', { ids: [q1.id, q2.id] }); }

  console.log('12) v15: 출하서 확인용 (아무것도 안 바꿈)');
  { const [w1, w2] = api('saveOrders', { orders: [Object.assign({}, B, { id: undefined, cust: '확인1' }), Object.assign({}, B, { id: undefined, cust: '확인2' })] }).orders;
    const before = JSON.stringify([gas.__tabs['주문'], gas.__tabs['주문_출하기록']]);
    const r = api('dayPreview', { date: '2026-11-21', ids: [w1.id] }).report;
    ok(r.preview && r.shipped.some(o => o.id === w1.id && o.shipped === '2026-11-21') && r.pending.some(o => o.id === w2.id) && !r.pending.some(o => o.id === w1.id), '확인용: 체크한 것은 출고 쪽, 나머지는 대기 쪽');
    ok(JSON.stringify([gas.__tabs['주문'], gas.__tabs['주문_출하기록']]) === before, '확인용: 주문·출하기록 시트는 한 글자도 안 바뀜');
    ok(/확인용 · 출고 처리 전/.test(OUT.report(r, OP.isAcc).sheets[0].rows[0][0].v) && /^출하서확인_/.test(OUT.day(r, def, OP.isAcc).name), '확인용 엑셀: 제목에 "확인용 · 출고 처리 전", 파일 이름 출하서확인_');
    throws(() => api('dayPreview', { date: 'x' }), '날짜 형식 거절');
    api('deleteOrders', { ids: [w1.id, w2.id] }); }

  console.log('13) v17: 품목별 준비 · 백업 · 차량출고');
  { const [o1] = api('saveOrders', { orders: [Object.assign({}, B, { id: undefined, cust: '품목준비상사', items: [{ name: 'STT-1.3', sensor: '', qty: 30, unit: '', note: '' }, { name: 'STT-2.6', sensor: '', qty: 60, unit: '', note: '' }] })] }).orders;
    let r = api('lineItem', { id: o1.id, k: 1, qty: 30, by: '홍' }).order;
    ok(r.itemReady['1'].q === 30 && !r.ready, 'STT-2.6 60개 중 30개만 준비 → 기록, 주문 준비완료는 아님');
    throws(() => api('lineItem', { id: o1.id, k: 1, qty: 61, by: '홍' }), '주문보다 많은 준비 수량 거절');
    r = api('lineItem', { id: o1.id, k: 0, qty: '', by: '홍' }).order;
    ok(r.itemReady['0'].q === 30 && !r.ready, 'STT-1.3 전부 준비 (빈칸 = 전부)');
    r = api('lineItem', { id: o1.id, k: 1, qty: 60, by: '홍' }).order;
    ok(r.ready && r.readyBy === '홍', '모든 품목이 다 준비되면 주문 준비완료도 켜짐');
    r = api('lineMark', { id: o1.id, what: 'tagged', on: true, by: '홍' }).order; ok(r.tagged, '  송장부착');
    r = api('lineItem', { id: o1.id, k: 1, qty: 50, by: '홍' }).order;
    ok(!r.ready && !r.tagged && r.itemReady['1'].q === 50, '품목 하나가 덜 되면 준비완료·송장부착 꺼짐');
    r = api('lineMark', { id: o1.id, what: 'ready', on: true, by: '김' }).order;
    ok(r.itemReady['0'].q === 30 && r.itemReady['1'].q === 60, '주문 준비완료 버튼 → 품목 전부 준비로');
    r = api('lineMark', { id: o1.id, what: 'ready', on: false, by: '김' }).order;
    ok(!Object.keys(r.itemReady || {}).length, '준비완료 취소 → 품목 준비도 지움');
    api('lineItem', { id: o1.id, k: 1, qty: 30, by: '홍' });
    const stale = Object.assign({}, api('boot').orders.find(o => o.id === o1.id), { itemReady: {}, memo: '사무실 고침' }); api('saveOrders', { orders: [stale] });
    ok(api('boot').orders.find(o => o.id === o1.id).itemReady['1'].q === 30, '사무실 저장이 품목 준비를 지우지 않음');
    const ed = Object.assign({}, api('boot').orders.find(o => o.id === o1.id)); ed.items = [ed.items[0], Object.assign({}, ed.items[1], { name: 'STT-2.6DE' })]; api('saveOrders', { orders: [ed] });
    ok(!api('lineBoot').orders.find(o => o.id === o1.id).items.some((it, k) => k === 1 && it.name === 'STT-2.6') && api('lineItem', { id: o1.id, k: 0, qty: 10, by: '홍' }).order.itemReady['1'] === undefined, '사무실이 품목명을 바꾸면 그 품목의 옛 준비 기록은 버림');
    const sp = api('shipOrder', { id: o1.id, date: '2026-11-19', lines: [{ k: 0, qty: 10, why: '자재부족' }, { k: 1, qty: 0, why: '자재부족' }] }).orders;
    ok(sp[1] && !Object.keys(sp[1].itemReady || {}).length && !sp[1].ready, '일부 출고로 생긴 잔량 주문은 준비 기록 없이 시작');
    const bk = api('backupAll'); ok(bk.orders[0][0] === '주문ID' && bk.orders.length > 3 && bk.custs[0][0] === '거래처명', '주문 전체 백업: 머리줄 + 모든 주문 · 주소록');
    api('deleteOrders', { ids: sp.map(o => o.id) }); }
  console.log('13b) v18: 준비완료·송장부착 = 품목 자동 체크');
  { const [o2] = api('saveOrders', { orders: [Object.assign({}, B, { id: undefined, cust: '자동체크상사', items: [{ name: 'STT-1.3', sensor: '', qty: 30, unit: '', note: '' }, { name: 'STT-2.6', sensor: '', qty: 60, unit: '', note: '' }] })] }).orders;
    let r = api('lineMark', { id: o2.id, what: 'tagged', on: true, by: '박' }).order;
    ok(r.ready && r.itemReady['0'].q === 30 && r.itemReady['1'].q === 60, '송장부착 → 준비완료 + 품목 전부 체크');
    const T = gas.__tabs['주문'], row = T.find(x => x[0] === o2.id), ci = T[0].indexOf('품목준비'); row[ci] = '';   // v17 전에 켠 준비완료 흉내
    r = api('lineItem', { id: o2.id, k: 0, qty: 20, by: '박' }).order;
    ok(!r.ready && !r.tagged && r.itemReady['0'].q === 20 && r.itemReady['1'].q === 60, '품목준비 칸이 비어 있어도 준비완료면 전부 체크로 보고, 하나 줄이면 나머지는 그대로');
    api('deleteOrders', { ids: [o2.id] }); }
  console.log('13c) v19: 날짜 미정 주문 송장부착 → 오늘 출고');
  { const td = api('lineBoot').today;
    const [o3] = api('saveOrders', { orders: [Object.assign({}, B, { id: undefined, cust: '미정상사', due: '11/20(금) 또는 11/23(월)', memo: '코드 X', items: [{ name: '온수기용', sensor: '', qty: 125, unit: '', note: '' }] })] }).orders;
    let r = api('lineMark', { id: o3.id, what: 'ready', on: true, by: '이' }).order; ok(r.due === '11/20(금) 또는 11/23(월)', '준비완료만으로는 예정 그대로');
    r = api('lineMark', { id: o3.id, what: 'tagged', on: true, by: '이' }).order;
    ok(r.due === td && r.memo === '(원래 예정: 11/20(금) 또는 11/23(월)) / 코드 X', '송장부착·출고준비 → 출고 예정 오늘, 원래 예정은 적요 앞에');
    r = api('lineMark', { id: o3.id, what: 'tagged', on: false, by: '이' }).order;
    ok(r.due === '11/20(금) 또는 11/23(월)' && r.memo === '코드 X', '취소하면 예정·적요 되돌림');
    const [o4] = api('saveOrders', { orders: [Object.assign({}, B, { id: undefined, cust: '내일상사', due: '2099-01-01', memo: '', items: [{ name: 'SV7', sensor: '', qty: 1, unit: '', note: '' }] })] }).orders;
    ok(api('lineMark', { id: o4.id, what: 'tagged', on: true, by: '이' }).order.due === '2099-01-01', '날짜가 정해진 주문은 미리 부착해도 예정 그대로');
    const [o5] = api('saveOrders', { orders: [Object.assign({}, B, { id: undefined, cust: '준비되면상사', due: '준비되면', memo: '', items: [{ name: 'SV7', sensor: '', qty: 1, unit: '', note: '' }] })] }).orders;
    r = api('lineMark', { id: o5.id, what: 'tagged', on: true, by: '이' }).order; ok(r.due === td && r.memo === '(원래 예정: 준비되면)', '"준비되면" → 오늘');
    r = api('lineMark', { id: o5.id, what: 'ready', on: false, by: '이' }).order; ok(r.due === '준비되면' && r.memo === '' && !r.tagged, '준비완료 취소(부착도 같이 꺼짐) → 예정 되돌림');
    api('deleteOrders', { ids: [o3.id, o4.id, o5.id] }); }
  console.log('13d) v20: 나중에 온 카톡을 기존 주문에 더함');
  { const R = '서브텍.홍길동차장님에게 답장\n제주 가나에너텍 …\n\nH200WF-W     X     50\n명판있음\n프로그램 있음\n\n같이 내일 경동화물로 출고할게요';
    let p = OP.parseOrder(R, { today: '2026-11-20' });
    ok(p.reply === '제주 가나에너텍' && p.cust === '제주 가나에너텍' && p.add && p.items.length === 1 && p.items[0].name === 'H200WF-W' && p.items[0].qty === 50 && p.carrier === '경동' && p.due === '2026-11-21' && p.dueSaid, '카톡 답장 → 원래 메시지 첫 줄이 거래처, 품목·경동·내일, 더하기 표시');
    p = OP.parseOrder('H200WF-W X 50\n같이 보내주세요', { today: '2026-11-20' }); ok(p.add && !p.cust, '"같이" → 더하기 표시 (거래처 없음)');
    ok(!OP.parseOrder('가나상사\nSV7 X 10\n택배', { today: '2026-11-20' }).add, '보통 발주는 더하기 아님');
    const [o6] = api('saveOrders', { orders: [Object.assign({}, B, { id: undefined, cust: '제주 가나에너텍', due: '2026-11-20', carrier: 'CJ', ship: '택배선불', memo: '급함', items: [{ name: 'SV7', sensor: 'X', qty: 10, unit: '', note: '' }] })] }).orders;
    api('lineItem', { id: o6.id, k: 0, qty: '', by: '홍' }); api('lineMark', { id: o6.id, what: 'tagged', on: true, by: '홍' });
    const r = api('addToOrders', { adds: [{ id: o6.id, items: p.items.length ? [{ name: 'H200WF-W', sensor: 'X', qty: 50, unit: '', note: '' }] : [], memo: '명판있음 / 프로그램 있음', due: '2026-11-21', dueSaid: true, carrier: '경동', pay: '', claim: false, mode: '화물', ship: '경동화물', raw: 'H200WF-W X 50' }] });
    const x = r.orders[0];
    ok(x.items.length === 2 && x.items[1].name === 'H200WF-W' && x.items[1].note === '명판있음 / 프로그램 있음' && x.memo === '급함', '품목은 뒤에 붙고, 품목 1개면 메모는 그 품목 메모로');
    ok(x.carrier === '경동' && x.ship === '경동화물' && x.due === '2026-11-21' && !x.ready && !x.tagged && x.itemReady['0'].q === 10, '배송·출고 예정은 새 메시지대로, 준비완료·송장부착 꺼짐, 원래 품목 체크는 그대로');
    ok(x.items[1].add && !x.items[0].add, '더한 품목에 추가 시각 표시 (생산 화면용)');
    ok(/\[추가\] H200WF-W X 50/.test(api('boot').orders.find(o => o.id === o6.id).raw), '원문에 추가 메시지 남김');
    api('setStatus', { ids: [o6.id], st: '출고완료' }); throws(() => api('addToOrders', { adds: [{ id: o6.id, items: [{ name: 'A', qty: 1 }] }] }), '출고완료 주문에는 더하지 않음');
    api('deleteOrders', { ids: [o6.id] }); }
  console.log('13e) v23: 출하서 한 거래처로 묶기');
  { const mk = (c, r) => api('saveOrders', { orders: [Object.assign({}, B, { id: undefined, cust: c, recv: r, memo: '', items: [{ name: 'SV7', sensor: '', qty: 1, unit: '', note: '' }] })] }).orders[0];
    const a1 = mk('와이코퍼레이션', '김가나'), a2 = mk('이다라', ''), a3 = mk('마바상사', '박마바');
    const r = api('bundleCust', { ids: [a1.id, a2.id, a3.id], cust: '와이코퍼레이션' }).orders;
    ok(r.every(o => o.cust === '와이코퍼레이션') && r[1].recv === '이다라' && r[2].recv === '박마바' && r[2].memo === '원래 거래처 마바상사', '묶기: 거래처 통일, 원래 이름은 받는분(없으면)·적요(있으면)');
    const rep = OUT.report({ date: '2026-11-23', shipped: r, pending: [] }, OP.isAcc);
    ok(rep.sheets[0].rows.filter(x => x && x[2] && x[2].v === '와이코퍼레이션').length === 1, '출하서 엑셀: 거래처 칸 한 번 (한 번호로 묶임)');
    throws(() => api('bundleCust', { ids: [a1.id], cust: 'x' }), '1건은 묶지 않음');
    api('deleteOrders', { ids: [a1.id, a2.id, a3.id] }); }
  console.log('13f) v24: 업체별 특이사항');
  { const sp = OP.specials('SV7    X     100    명판있음, 뒤 스티커 있음\n스티커있음, 1도 프로그램\n설명서 필요없음\n상호스티커 있음');
    ok(sp.map(p => p.k).join() === '명판,날짜스티커,스티커,프로그램,설명서,상호스티커' && sp.find(p => p.k === '설명서').neg && !sp.find(p => p.k === '명판').neg, '글에서 특이사항 10종 뽑기 (명판·뒤스티커·스티커·프로그램·설명서 X·상호스티커)');
    ok(OP.specials('H200WF-W X 50\nSV7 O 30\n택배').length === 0, '보통 발주는 특이사항 없음');
    const chat = ['2026년 11월 1일 오전 9:00, 홍 : 가나난방\nSV7 X 10 명판있음\n택배', '2026년 11월 2일 오전 9:00, 홍 : 가나난방\nSV7 X 20 명판있음\n택배', '2026년 11월 3일 오전 9:00, 홍 : 가나난방\nSV7 X 30\n택배', '2026년 11월 4일 오전 9:00, 홍 : 가나난방\nH7 X 5 명판있음 스티커있음\n택배', '2026년 11월 5일 오전 9:00, 홍 : 다라상사\nSV7 X 1 스티커있음\n택배'].join('\n');
    const L = OP.learnSpecs(chat, '2025-01-01'), g = L.find(x => x.cust === '가나난방');
    ok(g && g.hist.length === 4 && OP.usual(g).map(u => u.k).join() === '명판' && OP.usual(L.find(x => x.cust === '다라상사')).length === 0, '카톡 대화에서 배우기: 가나난방 평소 명판(3/4), 1건뿐인 다라상사는 평소 조건 없음');
    let r = api('specLearn', { rows: L }); ok(r.n === 2 && r.specs.find(x => x.cust === '가나난방').hist.length === 4 && gas.__tabs['주문_특이사항'], 'specLearn: 주문_특이사항 탭에 저장');
    const [o7] = api('saveOrders', { orders: [Object.assign({}, B, { id: undefined, cust: '가나난방', spec: [{ k: '포장', t: '개별포장' }, { k: '명판', t: '평소: 명판있음', u: 1 }], items: [{ name: 'SV7', sensor: 'X', qty: 1, unit: '', note: '' }] })] }).orders;
    const g2 = api('boot').specs.find(x => x.cust === '가나난방');
    ok(g2.hist.length === 5 && g2.hist[4].join() === '포장,명판' && g2.ex['포장'] === '개별포장' && g2.ex['명판'] !== '평소: 명판있음', '새 주문 저장 → 그 거래처 최근 발주에 이번 항목 추가 (배우기)');
    api('saveOrders', { orders: [Object.assign({}, api('boot').orders.find(o => o.id === o7.id), { memo: '고침' })] });
    ok(api('boot').specs.find(x => x.cust === '가나난방').hist.length === 5, '주문을 고쳐 저장할 때는 다시 세지 않음');
    ok(api('lineBoot').orders.find(o => o.id === o7.id).spec.length === 2, '생산 화면에 특이사항 보냄');
    let m = api('lineMark', { id: o7.id, what: 'ready', on: true, by: '홍', specOk: true }).order; ok(/ 홍$/.test(m.specOk), '생산 작업 전 확인 기록 (시각 + 이름)');
    api('saveOrders', { orders: [Object.assign({}, api('boot').orders.find(o => o.id === o7.id), { specOk: '' })] });
    ok(api('boot').orders.find(o => o.id === o7.id).specOk, '사무실 저장이 생산 확인 기록을 지우지 않음');
    m = api('addToOrders', { adds: [{ id: o7.id, items: [{ name: 'H7', qty: 1 }], spec: [{ k: '프로그램', t: '프로그램 있음' }, { k: '명판', t: '명판' }] }] }).orders[0];
    ok(m.spec.map(p => p.k).join() === '포장,명판,프로그램' && !m.specOk, '기존 주문에 추가 → 특이사항 합치고 확인은 다시');
    r = api('specOff', { cust: '가나난방', k: '명판', off: true }); ok(OP.usual(r.specs.find(x => x.cust === '가나난방')).every(u => u.k !== '명판'), '경고 끄기');
    api('deleteOrders', { ids: [o7.id] }); }
  { const o = OP.parseOrder('가나테크\nSV7 X 10\n차량출고'); ok(o.carrier === '직납' && o.mode === '차량' && o.shipRaw === '차량출고', '"차량출고" → 직납(차량), 출하서 표기 차량출고'); }

  console.log('14) 템플릿·버전');
  const idx = fs.readFileSync(path.join(D, 'Index.html'), 'utf8'), tags = idx.match(/<\?[\s\S]*?\?>/g) || [];
  ok((idx.match(/<\?/g) || []).length === 3 && tags.join() === "<?!= inc('Parse') ?>,<?!= inc('Xlsx') ?>,<?!= inc('Out') ?>", 'Index.html 의 <? ?> 는 끼워넣기 3개뿐 (다른 곳에 있으면 앱이 안 열림)');
  const av = (fs.readFileSync(path.join(D, 'Code.gs'), 'utf8').match(/var APP_VERSION = '([^']+)'/) || [])[1], hv = (idx.match(/var HTML_VERSION = '([^']+)'/) || [])[1];
  ok(av && av === hv, '버전 짝: Code.gs ' + av + ' = Index.html ' + hv);
  console.log(fail ? `\n실패 ${fail}개` : '\n모두 통과'); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
