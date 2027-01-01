/**
 * 카드 문자·알림을 붙여넣으면 지출 칸을 채워주는 해석기 (v21).
 *
 * 서버·외부 API 없이 **이 폰 안에서** 글자 규칙만으로 뽑는다. 붙여넣은 글은 어디로도 보내지 않고 저장하지도 않는다.
 * 맞춘 형식(사용자가 실제로 쓰는 두 가지):
 *   ① 항목이 한 줄씩 — "금액 1,500원 / 사용처 … / 거래시간 11/11 23:15 / 누적금액 …"
 *   ② 한 줄 문장형 — "15,030원 결제 | 가게이름" + "잔액 …"
 * 그 밖의 형식은 '금액'만이라도 찾아 채운다 (나머지는 사용자가 고른다).
 *
 * 새 카드 형식을 더할 때: 여기 규칙을 넓히고 smsParse.test.ts 에 그 문자를 (이름·카드번호는 가짜로) 넣는다.
 */
import { DateKey, Expense, ExpenseCategory } from '../types';
import { alive, todayKey } from './budget';

export interface ParsedSms {
  amount: number;
  /** 가게 이름 — 못 찾으면 빈 글자 */
  content: string;
  /** 문자에 날짜가 있으면 그 날, 없으면 오늘 */
  date: DateKey;
  /** 문자에 날짜가 있었는지 (없어서 오늘로 채웠으면 false) */
  hasDate: boolean;
}

export type SmsResult =
  | { ok: true; parsed: ParsedSms }
  | { ok: false; reason: 'empty' | 'cancel' | 'noAmount' };

/** 이 말이 앞에 붙은 금액은 쓴 돈이 아니다 */
const NOT_SPEND = /(잔액|누적|한도|잔여|포인트|적립|할부원금|이용가능)/;

const toNumber = (s: string): number => Number(s.replace(/[^\d]/g, '')) || 0;

function findAmount(lines: string[]): number {
  // ① "금액 1,500원" — 줄 맨 앞이 딱 '금액' (누적금액·결제금액 줄과 구분)
  for (const l of lines) {
    const m = l.match(/^(?:결제|승인|이용|사용)?금액\s*:?\s*([\d,]+)\s*원/);
    if (m) return toNumber(m[1]);
  }
  // ② "15,030원 결제" 처럼 금액 바로 뒤에 쓴 말이 붙은 것
  for (const l of lines) {
    const m = l.match(/([\d,]+)\s*원\s*(?:결제|승인|사용|이용|출금)/);
    if (m && !NOT_SPEND.test(l.slice(0, m.index))) return toNumber(m[1]);
  }
  // ③ 그 밖 — 잔액·누적이 아닌 첫 금액
  for (const l of lines) {
    const re = /([\d,]+)\s*원/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(l))) {
      const before = l.slice(0, m.index);
      if (NOT_SPEND.test(before.slice(-12))) continue;
      const n = toNumber(m[1]);
      if (n > 0) return n;
    }
  }
  return 0;
}

function findMerchant(lines: string[]): string {
  // ① "사용처 가게이름" / "가맹점 가게이름"
  for (const l of lines) {
    const m = l.match(/^(?:사용처|가맹점(?:명)?|이용처|상호)\s*:?\s*(.+)$/);
    if (m) return m[1].trim();
  }
  // ② "15,030원 결제 | 가게이름"
  for (const l of lines) {
    const m = l.match(/원\s*(?:결제|승인|사용|이용)\s*[|｜]\s*(.+)$/);
    if (m) return m[1].trim();
  }
  return '';
}

/** "11/11 23:15" · "11.11" · "11월 11일" — 연도는 문자에 없으므로 오늘 기준으로 정한다 */
function findDate(lines: string[], now: Date): DateKey | null {
  const text = lines.filter(l => !NOT_SPEND.test(l)).join('\n');
  const m = text.match(/(?:^|[^\d])(\d{1,2})\s*[/.월]\s*(\d{1,2})(?:일)?(?=$|[^\d/.])/);
  if (!m) return null;
  const mo = Number(m[1]);
  const d = Number(m[2]);
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  let y = now.getFullYear();
  // 1월에 12월 문자를 붙여넣는 경우 — 미래 날짜가 되면 작년으로 본다
  const key = (yy: number) => `${yy}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  if (key(y) > todayKey(now)) y -= 1;
  return key(y);
}

const toLines = (raw: string): string[] =>
  (raw ?? '').split(/\r?\n/).map(l => l.trim()).filter(Boolean);

const isCancel = (lines: string[]): boolean => lines.some(l => /취소/.test(l));

/** 문자 한 건에서 금액·가게·날짜를 뽑는다 (취소 여부는 따지지 않는다). 금액이 없으면 null */
function parseLines(lines: string[], now: Date): ParsedSms | null {
  const amount = findAmount(lines);
  if (!(amount > 0)) return null;
  const date = findDate(lines, now);
  return {
    amount,
    content: findMerchant(lines).slice(0, 40),
    date: date ?? todayKey(now),
    hasDate: date !== null,
  };
}

export function parseSms(raw: string, now: Date = new Date()): SmsResult {
  const lines = toLines(raw);
  if (!lines.length) return { ok: false, reason: 'empty' };
  // 취소 문자는 지출이 아니다 — 잘못 넣으면 쓴 돈이 두 번 잡힌다
  if (isCancel(lines)) return { ok: false, reason: 'cancel' };
  const parsed = parseLines(lines, now);
  return parsed ? { ok: true, parsed } : { ok: false, reason: 'noAmount' };
}

// ---------------------- 여러 건 한 번에 (v25) ----------------------

/** 새 문자가 시작되는 줄 — ① "금액 7,500원" ② "15,030원 결제 | 가게" */
const START_LINE = [
  /^(?:결제|승인|이용|사용)?금액\s*:?\s*[\d,]+\s*원/,
  /[\d,]+\s*원\s*(?:결제|승인|사용|이용|출금)\s*[|｜]/,
];
/** 앞 문자의 본문 줄 — 이런 줄은 다음 문자의 머리글로 옮기지 않는다 */
const BODY_LABEL = /^(?:카드|손님명|거래종류|거래구분|사용처|가맹점|이용처|상호|거래시간|승인시간|일시|누적|잔액|할부|포인트|적립)/;

/**
 * 금액 줄 바로 위에 붙은 **다음 문자의 머리글**인가 — `[Web발신]`, `[승인취소]`,
 * `[토스뱅크] 체크카드 국내 결제`, `홍*동님의 예시카드 카드` 같은 줄.
 * 금액(N원)이 있거나 앞 문자의 항목 이름으로 시작하면 머리글이 아니다.
 * ⚠️ 머리글을 앞 문자에 남겨 두면 `[승인취소]` 가 앞 결제를 취소로 만들고 진짜 취소가 결제로 잡힌다.
 */
function isHeader(line: string): boolean {
  return !/[\d,]+\s*원/.test(line) && !BODY_LABEL.test(line) && line.length <= 40;
}

/**
 * 한꺼번에 붙여넣은 글을 문자 한 건씩 나눈다.
 *  1) 빈 줄로 나눈다 (문자를 하나씩 복사해 이어 붙이면 보통 빈 줄이 생긴다)
 *  2) 빈 줄 없이 붙은 덩어리에 '금액 줄'(① `금액 N원` ② `N원 결제 | 가게`)이 두 번 넘게 있으면
 *     그 줄마다 새 문자로 본다 → 빈 줄이 있든 없든 나뉘고, 문장형은 한 줄이 한 건이 된다.
 *     금액 줄 바로 위(세 줄 안)의 머리글 줄은 새 문자 쪽으로 붙인다 (isHeader)
 */
export function splitMessages(raw: string): string[] {
  const blocks = (raw ?? '').replace(/\r\n/g, '\n').split(/\n\s*\n/);
  const out: string[] = [];
  for (const block of blocks) {
    const lines = toLines(block);
    if (!lines.length) continue;
    const starts = lines
      .map((l, i) => (START_LINE.some(re => re.test(l)) ? i : -1))
      .filter(i => i >= 0);
    if (starts.length < 2) { out.push(lines.join('\n')); continue; }
    const cuts = starts.slice(1).map((i, n) => {
      const floor = Math.max(starts[n] + 1, i - 3);     // 앞 문자의 금액 줄보다 위로는 안 간다
      let k = i;
      while (k - 1 >= floor && isHeader(lines[k - 1])) k -= 1;
      return k;
    });
    let from = 0;
    for (const c of cuts) {
      if (c > from) out.push(lines.slice(from, c).join('\n'));
      from = c;
    }
    out.push(lines.slice(from).join('\n'));
  }
  return out;
}

export interface ManyItem extends ParsedSms {
  /** 같은 붙여넣기 안에 똑같은 문자가 앞에 또 있었다 (두 번 복사한 것) */
  repeated?: boolean;
  /** 같은 붙여넣기 안의 취소 문자와 금액·가게가 맞는다 */
  canceled?: boolean;
}

export interface ManyResult {
  items: ManyItem[];
  /** 취소 문자 수 (지출로 넣지 않는다) */
  cancelCount: number;
  /** 금액을 못 찾은 덩어리 수 */
  failedCount: number;
}

/**
 * 여러 문자를 한 번에 해석한다. 붙여넣은 순서를 지킨다.
 * 취소 문자는 지출로 넣지 않고, 같은 붙여넣기 안에 금액·가게가 맞는 결제가 있으면 그 결제에 '취소됨'을 단다.
 */
export function parseMany(raw: string, now: Date = new Date()): ManyResult {
  const items: ManyItem[] = [];
  const cancels: ParsedSms[] = [];
  const seen = new Set<string>();
  let failedCount = 0;
  for (const block of splitMessages(raw)) {
    const lines = toLines(block);
    const parsed = parseLines(lines, now);
    if (isCancel(lines)) { if (parsed) cancels.push(parsed); continue; }
    if (!parsed) { failedCount += 1; continue; }
    const key = lines.join('\n');
    items.push(seen.has(key) ? { ...parsed, repeated: true } : parsed);
    seen.add(key);
  }
  for (const c of cancels) {
    const hit = items.find(i => !i.canceled && !i.repeated && i.amount === c.amount
      && (!c.content || !i.content || i.content === c.content));
    if (hit) hit.canceled = true;
  }
  return { items, cancelCount: cancels.length, failedCount };
}

/**
 * 이미 적어 둔 지출 같은지 — 같은 날·같은 금액이고 가게 이름이 같거나 한쪽이 비었으면.
 * (시각은 저장하지 않아서, 같은 날 같은 가게에서 같은 금액을 두 번 쓴 경우도 걸린다 →
 *  그래서 막지 않고 '체크만 꺼 둔다'. 사용자가 다시 켜면 저장된다)
 */
export function alreadyRecorded(
  p: { amount: number; date: DateKey; content: string }, history: Expense[],
): boolean {
  const name = (p.content ?? '').trim();
  return history.some(e => {
    if (!alive(e) || e.noSpend || e.date !== p.date || e.amount !== p.amount) return false;
    const other = (e.content ?? '').trim();
    return !name || !other || other === name;
  });
}

// ---------------------- 카테고리 짐작 ----------------------

/** 가게 이름에 이 글자가 있으면 그 카테고리. 위에서부터 먼저 맞는 것 (쿠팡이츠가 쿠팡보다 먼저) */
const KEYWORDS: [ExpenseCategory, RegExp][] = [
  ['식비', /(쿠팡이츠|배달|배민|우아한형제|요기요|식당|반점|분식|국밥|치킨|피자|버거|맥도날드|롯데리아|카페|커피|스타벅스|이디야|메가엠지씨|컴포즈|빽다방|투썸|베이커리|파리바게|뚜레쥬르|편의점|GS25|CU|씨유|세븐일레븐|이마트24|마트|이마트|홈플러스|하나로|정육|반찬|더프레시|노브랜드|트레이더스|코스트코|식자재|꽈배기|꽈백|김밥|도넛|떡볶이|족발|보쌈|돈까스|초밥|칼국수|짜장)/i],
  ['교통', /(주유|오일|에너지|충전소|택시|카카오T|카카오모빌리티|버스|지하철|철도|코레일|SRT|하이패스|도로공사|주차|티머니)/i],
  ['의료', /(약국|병원|의원|치과|한의원|소아과|내과|이비인후과|안과|피부과)/],
  ['육아', /(어린이집|유치원|키즈|아동|유아|완구|토이|베이비|학원|문구)/],
  ['여가', /(넷플릭스|유튜브|구글페이먼트|구글플레이|애플|디즈니|티빙|웨이브|왓챠|멜론|스포티파이|CGV|메가박스|롯데시네마|영화|노래|PC방|게임)/i],
  ['생활', /(크린토피아|세탁|빨래|관리비|도시가스|한국전력|수도|통신|KT|SKT|SK텔레콤|LG유플러스|유플러스|보험|미용|헤어|이발|철물|인테리어)/i],
  ['쇼핑', /(쿠팡|네이버페이|네이버파이낸셜|11번가|지마켓|옥션|SSG|무신사|다이소|올리브영|백화점|아울렛|유니클로|이케아)/i],
];

/** 가게 이름 비교용 — 공백·대소문자를 무시하고, 문자에서 잘린 `(…` 뒤는 버린다 ("지에스더프레시(GS" → "지에스더프레시") */
export function shopKey(name: string): string {
  return (name ?? '').split(/[(（]/)[0].replace(/\s+/g, '').toLowerCase();
}

/**
 * 같은 가게(다른 지점 포함)로 볼 만한가.
 * 앞글자가 4자 넘게 같고, 그게 짧은 쪽 이름의 절반을 넘으면 같은 가게로 본다.
 *   꽈백최선생시장점 ↔ 꽈백최선생역앞점 (꽈백최선생 5자) → 같음
 *   스타벅스강남점 ↔ 스타벅스역삼점 (스타벅스 4자) → 같음
 *   롯데마트 ↔ 롯데리아 (롯데 2자) · 이마트24 ↔ 이마트트레이더스 (이마트 3자) → 다름
 */
export function similarShop(a: string, b: string): boolean {
  const x = shopKey(a);
  const y = shopKey(b);
  if (!x || !y) return false;
  if (x === y) return true;
  let n = 0;
  while (n < x.length && n < y.length && x[n] === y[n]) n += 1;
  return n >= 4 && n * 2 >= Math.min(x.length, y.length);
}

export interface Learned {
  category: ExpenseCategory | null;
  /** 이 가게에서 지난번에 쓴 사람 (기록으로 배운 것만. 글자 규칙으로는 알 수 없다) */
  personId?: string;
  /** same = 같은 이름 · similar = 같은 가게 다른 지점 · keyword = 가게 이름 글자 규칙 */
  how: 'same' | 'similar' | 'keyword' | null;
}

/**
 * 전에 적은 기록에서 배운다 (v26) — 가게 이름으로 카테고리와 쓴 사람을 고른다.
 *  1) **같은 이름**으로 적은 적이 있으면 가장 최근 그때의 카테고리·사람
 *  2) 없으면 **같은 가게 다른 지점**(similarShop)의 가장 최근 기록
 *  3) 없으면 흔한 가게 이름 글자로 카테고리만 (사람은 모름)
 *  4) 그래도 모르면 null
 * 한 번 고쳐서 저장하면 그게 '가장 최근'이 되어 다음부터 그렇게 나온다.
 */
export function learnFromHistory(content: string, history: Expense[]): Learned {
  const name = (content ?? '').trim();
  if (!name) return { category: null, how: null };
  const newer = (a: Expense, b: Expense | null) =>
    !b || a.date > b.date || (a.date === b.date && a.createdAt > b.createdAt);
  let same: Expense | null = null;
  let similar: Expense | null = null;
  for (const e of history) {
    if (!alive(e) || e.noSpend || e.giftId) continue;
    const other = (e.content ?? '').trim();
    if (!other) continue;
    if (shopKey(other) === shopKey(name)) { if (newer(e, same)) same = e; }
    else if (similarShop(other, name) && newer(e, similar)) similar = e;
  }
  const hit = same ?? similar;
  if (hit) return { category: hit.category, personId: hit.personId, how: same ? 'same' : 'similar' };
  for (const [cat, re] of KEYWORDS) if (re.test(name)) return { category: cat, how: 'keyword' };
  return { category: null, how: null };
}

/**
 * 가게 이름으로 카테고리를 짐작한다 — learnFromHistory 의 카테고리만.
 * (같은 이름 → 같은 가게 다른 지점 → 가게 이름 글자 → null)
 */
export function guessCategory(content: string, history: Expense[]): ExpenseCategory | null {
  return learnFromHistory(content, history).category;
}
