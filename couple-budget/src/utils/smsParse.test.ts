import {
  alreadyRecorded, guessCategory, learnFromHistory, parseMany, parseSms, shopKey, similarShop, splitMessages,
} from './smsParse';
import { Expense } from '../types';

// 2026-11-13 (금)
const NOW = new Date(2026, 10, 13, 9, 0, 0);

// 실제 문자 모양을 따르되 이름·카드번호·가게 지점은 가짜다 (공개 저장소)
const KEY_VALUE = `금액 1,500원
카드 가나1*2*
손님명 홍*동
거래종류 신용
거래구분 일시불
사용처 구글페이먼트코리아
거래시간 11/11 23:15
누적금액 366,400원`;

const ONE_LINE = `[토스뱅크] 체크카드 국내 결제
홍*동님의 예시카드 카드
15,030원 결제 | 크린토피아 서울역점
잔액 144,816원`;

function ok(raw: string) {
  const r = parseSms(raw, NOW);
  if (!r.ok) throw new Error(`해석 실패: ${r.reason}`);
  return r.parsed;
}

describe('parseSms — 항목이 한 줄씩 오는 문자', () => {
  it('금액·사용처·거래시간을 뽑는다', () => {
    expect(ok(KEY_VALUE)).toEqual({
      amount: 1500, content: '구글페이먼트코리아', date: '2026-11-11', hasDate: true,
    });
  });

  it('누적금액을 쓴 돈으로 착각하지 않는다 (줄 순서가 바뀌어도)', () => {
    const swapped = KEY_VALUE.split('\n').reverse().join('\n');
    expect(ok(swapped).amount).toBe(1500);
  });
});

describe('parseSms — 한 줄 문장형 문자', () => {
  it('금액·가게 이름을 뽑고, 날짜가 없으면 오늘로 채운다', () => {
    expect(ok(ONE_LINE)).toEqual({
      amount: 15030, content: '크린토피아 서울역점', date: '2026-11-13', hasDate: false,
    });
  });

  it('잔액을 쓴 돈으로 착각하지 않는다', () => {
    expect(ok('잔액 144,816원\n15,030원 결제 | 가게').amount).toBe(15030);
  });
});

describe('parseSms — 그 밖', () => {
  it('모르는 형식이어도 금액은 찾는다', () => {
    const p = ok('[Web발신] 예시카드(1234) 승인 홍*동 12,500원 일시불 11/13 12:31 가게이름');
    expect(p.amount).toBe(12500);
    expect(p.date).toBe('2026-11-13');
  });

  it('취소 문자는 채우지 않는다', () => {
    expect(parseSms(`${ONE_LINE}\n결제 취소`, NOW)).toEqual({ ok: false, reason: 'cancel' });
  });

  it('빈 글·금액 없는 글', () => {
    expect(parseSms('   \n ', NOW)).toEqual({ ok: false, reason: 'empty' });
    expect(parseSms('안녕하세요 내일 봬요', NOW)).toEqual({ ok: false, reason: 'noAmount' });
    expect(parseSms('잔액 10,000원', NOW)).toEqual({ ok: false, reason: 'noAmount' });
  });

  it('1월에 붙여넣은 12월 문자는 작년 12월이다', () => {
    const r = parseSms('금액 1,000원\n거래시간 12/30 10:00', new Date(2027, 0, 2, 9));
    expect(r.ok && r.parsed.date).toBe('2026-12-30');
  });

  it('말이 안 되는 날짜는 무시하고 오늘로 채운다', () => {
    const p = ok('금액 1,000원\n거래시간 13/45 10:00');
    expect(p).toMatchObject({ date: '2026-11-13', hasDate: false });
  });

  it('가게 이름이 너무 길면 40자로 자른다', () => {
    expect(ok(`금액 1,000원\n사용처 ${'가'.repeat(60)}`).content).toHaveLength(40);
  });
});

describe('guessCategory — 가게 이름으로 카테고리 짐작', () => {
  const past = (content: string, category: Expense['category'], date: string): Expense => ({
    id: `${content}-${date}`, date, month: date.slice(0, 7), amount: 1000, category, content,
    personId: 'p1', createdAt: 1, updatedAt: 1,
  });

  it('흔한 가게 이름 글자로 짐작한다', () => {
    expect(guessCategory('크린토피아 서울역점', [])).toBe('생활');
    expect(guessCategory('구글페이먼트코리아', [])).toBe('여가');
    expect(guessCategory('스타벅스 강남점', [])).toBe('식비');
    expect(guessCategory('쿠팡이츠', [])).toBe('식비');
    expect(guessCategory('쿠팡', [])).toBe('쇼핑');
    expect(guessCategory('OO주유소', [])).toBe('교통');
    expect(guessCategory('튼튼약국', [])).toBe('의료');
  });

  it('전에 같은 이름으로 적은 카테고리가 먼저다 — 가장 최근 것', () => {
    const history = [
      past('구글페이먼트코리아', '생활', '2026-09-01'),
      past('구글페이먼트코리아', '육아', '2026-10-01'),
    ];
    expect(guessCategory('구글페이먼트코리아', history)).toBe('육아');
  });

  it('지운 기록은 보지 않는다', () => {
    const history = [{ ...past('구글페이먼트코리아', '육아', '2026-10-01'), deleted: true }];
    expect(guessCategory('구글페이먼트코리아', history)).toBe('여가');
  });

  it('모르는 가게·빈 이름은 null', () => {
    expect(guessCategory('가나다라', [])).toBeNull();
    expect(guessCategory('  ', [])).toBeNull();
  });
});

// ---------------------------------------------------------------- 여러 건 (v25)

// 사용자가 보낸 실제 모양 두 건 (이름·카드번호·지점은 가짜) — 12월 문자를 12월에 붙여넣는다
const DEC = new Date(2026, 11, 13, 9, 0, 0);
const A = `금액 7,500원
카드 가나1*2*
손님명 홍*동
거래종류 신용
거래구분 일시불
사용처 꽈백최선생역앞점
거래시간 12/12 19:41
누적금액 78,506원`;
const B = `금액 2,400원
카드 가나1*2*
손님명 홍*동
거래종류 신용
거래구분 일시불
사용처 지에스더프레시(GS
거래시간 12/12 12:25
누적금액 71,006원`;

describe('splitMessages — 붙여넣은 글을 한 건씩 나누기', () => {
  it('빈 줄로 나눈다', () => {
    expect(splitMessages(`${A}\n\n${B}`)).toEqual([A, B]);
  });

  it('빈 줄이 여러 개거나 공백만 있는 줄이어도 된다', () => {
    expect(splitMessages(`\n${A}\n   \n\n${B}\n\n`)).toHaveLength(2);
  });

  it('빈 줄 없이 붙어 있어도 금액 줄마다 나눈다', () => {
    expect(splitMessages(`${A}\n${B}`)).toEqual([A, B]);
  });

  it('[Web발신] 머리글은 다음 문자 쪽에 붙인다', () => {
    const out = splitMessages(`[Web발신]\n${A}\n[Web발신]\n${B}`);
    expect(out).toHaveLength(2);
    expect(out[1].startsWith('[Web발신]\n금액 2,400원')).toBe(true);
    expect(out[0].endsWith('누적금액 78,506원')).toBe(true);
  });

  it('한 줄 문장형도 나눈다', () => {
    const t = '1,000원 결제 | 가게하나\n잔액 9,000원\n2,000원 결제 | 가게둘\n잔액 7,000원';
    expect(splitMessages(t)).toEqual(['1,000원 결제 | 가게하나\n잔액 9,000원', '2,000원 결제 | 가게둘\n잔액 7,000원']);
  });

  it('한 건이면 한 건, 빈 글이면 없음', () => {
    expect(splitMessages(A)).toEqual([A]);
    expect(splitMessages('  \n ')).toEqual([]);
  });
});

describe('parseMany — 여러 문자를 한 번에', () => {
  it('사용자가 보낸 두 건을 그대로 읽는다 (누적금액은 쓴 돈이 아니다)', () => {
    const r = parseMany(`${A}\n\n${B}`, DEC);
    expect(r.items.map(i => [i.amount, i.content, i.date])).toEqual([
      [7500, '꽈백최선생역앞점', '2026-12-12'],
      [2400, '지에스더프레시(GS', '2026-12-12'],
    ]);
    expect(r).toMatchObject({ cancelCount: 0, failedCount: 0 });
  });

  it('형식이 섞여도 된다', () => {
    const r = parseMany(`${A}\n\n${ONE_LINE}`, DEC);
    expect(r.items.map(i => i.amount)).toEqual([7500, 15030]);
  });

  it('같은 문자를 두 번 붙여넣으면 두 번째에 표시한다', () => {
    const r = parseMany(`${A}\n\n${A}`, DEC);
    expect(r.items.map(i => !!i.repeated)).toEqual([false, true]);
  });

  it('취소 문자는 넣지 않고, 맞는 결제에 취소됨을 단다', () => {
    const cancel = '[승인취소]\n금액 7,500원\n사용처 꽈백최선생역앞점\n거래시간 12/12 20:10';
    const r = parseMany(`${A}\n\n${B}\n\n${cancel}`, DEC);
    expect(r.items).toHaveLength(2);
    expect(r.items.map(i => !!i.canceled)).toEqual([true, false]);
    expect(r.cancelCount).toBe(1);
  });

  it('금액이 없는 덩어리는 세기만 하고 뺀다', () => {
    const r = parseMany(`${A}\n\n광고 문자입니다\n\n${B}`, DEC);
    expect(r.items).toHaveLength(2);
    expect(r.failedCount).toBe(1);
  });

  it('한 건만 붙여넣어도 같은 결과', () => {
    const r = parseMany(A, DEC);
    expect(r.items).toHaveLength(1);
    expect(r.items[0]).toMatchObject({ amount: 7500, hasDate: true });
  });
});

describe('alreadyRecorded — 이미 적은 지출인지', () => {
  const saved = (over: Partial<Expense>): Expense => ({
    id: 'x', date: '2026-12-12', month: '2026-12', amount: 7500, category: '식비',
    content: '꽈백최선생역앞점', personId: 'p1', createdAt: 1, updatedAt: 1, ...over,
  });
  const item = { amount: 7500, date: '2026-12-12', content: '꽈백최선생역앞점' };

  it('같은 날·같은 금액·같은 가게면 이미 적은 것', () => {
    expect(alreadyRecorded(item, [saved({})])).toBe(true);
  });
  it('가게 이름이 한쪽에 없으면 날짜·금액만 본다', () => {
    expect(alreadyRecorded({ ...item, content: '' }, [saved({})])).toBe(true);
    expect(alreadyRecorded(item, [saved({ content: '' })])).toBe(true);
  });
  it('날짜·금액·가게 중 하나라도 다르면 새 지출', () => {
    expect(alreadyRecorded(item, [saved({ date: '2026-12-11', month: '2026-12' })])).toBe(false);
    expect(alreadyRecorded(item, [saved({ amount: 7400 })])).toBe(false);
    expect(alreadyRecorded(item, [saved({ content: '다른 가게' })])).toBe(false);
  });
  it('지운 기록·안 쓴 날 표시는 세지 않는다', () => {
    expect(alreadyRecorded(item, [saved({ deleted: true })])).toBe(false);
    expect(alreadyRecorded(item, [saved({ noSpend: true })])).toBe(false);
  });
});

describe('guessCategory — 새로 넣은 가게 글자 (v25)', () => {
  it('마트·꽈배기 가게는 식비', () => {
    expect(guessCategory('지에스더프레시(GS', [])).toBe('식비');
    expect(guessCategory('꽈백최선생역앞점', [])).toBe('식비');
  });
  it('주유소는 여전히 교통 (지에스칼텍스가 식비로 가지 않게)', () => {
    expect(guessCategory('지에스칼텍스 주유소', [])).toBe('교통');
  });
});

describe('splitMessages — 빈 줄 없이 붙여넣어도 나뉜다 (v25 보강)', () => {
  const C = A.replace('7,500', '3,300').replace('꽈백최선생역앞점', '역앞김밥');
  const TOSS = (n: string, shop: string) =>
    `[토스뱅크] 체크카드 국내 결제\n홍*동님의 예시카드 카드\n${n}원 결제 | ${shop}\n잔액 100,000원`;

  it('"금액 N원" 줄이 나올 때마다 자른다 — 세 건', () => {
    const out = splitMessages(`${A}\n${B}\n${C}`);
    expect(out).toEqual([A, B, C]);
  });

  it('문장형은 한 줄이 한 건이다 (다른 줄이 없어도)', () => {
    const r = parseMany('1,000원 결제 | 가게하나\n2,000원 결제 | 가게둘\n3,000원 결제 | 가게셋', DEC);
    expect(r.items.map(i => [i.amount, i.content])).toEqual([
      [1000, '가게하나'], [2000, '가게둘'], [3000, '가게셋'],
    ]);
  });

  it('문장형의 머리글 두 줄은 그 결제 쪽에 붙는다 (앞 결제의 잔액 줄은 앞에 남는다)', () => {
    const out = splitMessages(`${TOSS('15,030', '크린토피아')}\n${TOSS('8,000', '빵집')}`);
    expect(out).toEqual([TOSS('15,030', '크린토피아'), TOSS('8,000', '빵집')]);
  });

  it('두 형식이 빈 줄 없이 섞여도 나뉜다', () => {
    const r = parseMany(`${A}\n${TOSS('15,030', '크린토피아')}\n${B}`, DEC);
    expect(r.items.map(i => i.amount)).toEqual([7500, 15030, 2400]);
  });

  it('[승인취소] 머리글이 앞 결제에 붙지 않는다 — 앞 결제가 취소로 바뀌면 안 된다', () => {
    const cancelB = '[승인취소]\n금액 2,400원\n사용처 지에스더프레시(GS\n거래시간 12/12 12:30';
    const out = splitMessages(`${A}\n${cancelB}`);
    expect(out[0].endsWith('누적금액 78,506원')).toBe(true);
    expect(out[1].startsWith('[승인취소]')).toBe(true);
    // 금액이 다른 취소 — 앞 결제(7,500)는 그대로 넣고, 취소(2,400)는 결제로 잡히지 않는다
    const r = parseMany(`${A}\n${cancelB}`, DEC);
    expect(r.items.map(i => [i.amount, !!i.canceled])).toEqual([[7500, false]]);
    expect(r.cancelCount).toBe(1);
  });

  it('같은 결제와 취소가 빈 줄 없이 붙으면 그 결제에 취소됨', () => {
    const cancelA = '[승인취소]\n금액 7,500원\n사용처 꽈백최선생역앞점\n거래시간 12/12 20:10';
    const r = parseMany(`${A}\n${B}\n${cancelA}`, DEC);
    expect(r.items.map(i => [i.amount, !!i.canceled])).toEqual([[7500, true], [2400, false]]);
  });
});

describe('지난 기록에서 배우기 (v26)', () => {
  const rec = (content: string, over: Partial<Expense> = {}): Expense => ({
    id: content + (over.date ?? ''), date: '2026-12-01', month: '2026-12', amount: 1000, category: '식비',
    content, personId: 'p1', createdAt: 1, updatedAt: 1, ...over,
  });

  it('가게 이름 비교는 공백·대소문자·잘린 괄호 뒤를 무시한다', () => {
    expect(shopKey('지에스더프레시(GS')).toBe('지에스더프레시');
    expect(shopKey(' Mega 커피 ')).toBe('mega커피');
  });

  it('같은 가게 다른 지점은 같은 가게로 본다', () => {
    expect(similarShop('꽈백최선생시장점', '꽈백최선생역앞점')).toBe(true);
    expect(similarShop('스타벅스강남점', '스타벅스역삼점')).toBe(true);
  });

  it('앞 두세 글자만 같은 다른 가게는 아니다', () => {
    expect(similarShop('롯데마트', '롯데리아')).toBe(false);
    expect(similarShop('이마트24', '이마트트레이더스')).toBe(false);
    expect(similarShop('', '꽈백')).toBe(false);
  });

  it('같은 이름이면 가장 최근의 카테고리와 쓴 사람', () => {
    const h = [
      rec('동네빵집', { date: '2026-12-01', category: '식비', personId: 'p1' }),
      rec('동네빵집', { date: '2026-12-05', category: '육아', personId: 'shared' }),
    ];
    expect(learnFromHistory('동네빵집', h)).toEqual({ category: '육아', personId: 'shared', how: 'same' });
  });

  it('같은 이름이 없으면 같은 가게 다른 지점에서 배운다', () => {
    const h = [rec('꽈백최선생시장점', { category: '여가', personId: 'p2' })];
    expect(learnFromHistory('꽈백최선생역앞점', h)).toEqual({ category: '여가', personId: 'p2', how: 'similar' });
  });

  it('같은 이름이 다른 지점보다 먼저다 (다른 지점이 더 최근이어도)', () => {
    const h = [
      rec('꽈백최선생역앞점', { date: '2026-12-01', category: '식비' }),
      rec('꽈백최선생시장점', { date: '2026-12-09', category: '여가' }),
    ];
    expect(learnFromHistory('꽈백최선생역앞점', h).category).toBe('식비');
  });

  it('기록이 없으면 가게 이름 글자로 카테고리만 (사람은 모름)', () => {
    expect(learnFromHistory('지에스더프레시(GS', [])).toEqual({ category: '식비', how: 'keyword' });
  });

  it('아무것도 모르면 null', () => {
    expect(learnFromHistory('한빛상회', [])).toEqual({ category: null, how: null });
    expect(learnFromHistory('', [rec('한빛상회')])).toEqual({ category: null, how: null });
  });

  it('지운 기록·안 쓴 날·경조사에서 온 줄에서는 배우지 않는다', () => {
    const h = [
      rec('한빛상회', { deleted: true, category: '생활' }),
      rec('한빛상회', { noSpend: true, category: '생활' }),
      rec('한빛상회', { giftId: 'g1', category: '기타' }),
    ];
    expect(learnFromHistory('한빛상회', h).how).toBeNull();
  });

  it('guessCategory 도 다른 지점 기록을 쓴다 (한 건 붙여넣기)', () => {
    expect(guessCategory('스타벅스역삼점', [rec('스타벅스강남점', { category: '여가' })])).toBe('여가');
  });
});
