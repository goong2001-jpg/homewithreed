import { HANJA, hanjaOf, hunEum, isExamWord } from './hanja';
import { HanjaQuestion, QuizKind, Rand, makeQuestion, shuffle, withWrong } from './quiz';

/**
 * 📄 시험지 — 공책에 적어 푸는 연습 시험 모양.
 *  1부: 문장 속 한자어 — 밑줄 친 낱말 읽기 / 동그라미 한 한자의 훈음
 *       ("다가오는 (火)曜日에는 …" → 불 화, "내 동생은 男子예요" → 남자)
 *  2부: ※ 다음 한자를 보고 알맞은 정답을 고르시오 — 훈음 고르기 · 한자 찾기 · 낱말 읽기
 * 한 장에 다 풀고 '채점하기'를 누르면 빨간 펜으로 ⭕ / 빗금과 정답·훈음을 적어 준다.
 */

export interface SheetSentence {
  /** 문장 — 한자어 자리를 {…} 로 표시한다 */
  text: string;
  /** 한자어 읽기 */
  reading: string;
  /** 동그라미 칠 글자 — 8급이 아닌 글자가 섞인 낱말은 이 글자의 훈음을 묻는다 */
  focus?: string;
}

/**
 * 문장 모음. 아이 생활에서 쓰는 말로, 낱말마다 한 문장.
 * 8급 글자로만 된 낱말은 읽기를, 다른 글자가 섞인 낱말(火曜日, 北極 …)은 동그라미 글자의 훈음을 묻는다.
 */
export const SENTENCES: SheetSentence[] = [
  // 읽기 — 8급 글자로만 된 낱말
  { text: '{一月}에는 눈사람을 만들었어요.', reading: '일월' },
  { text: '{三月}이 되면 학교에 가요.', reading: '삼월' },
  { text: '어린이날은 {五月}에 있어요.', reading: '오월' },
  { text: '{六月}에는 비가 많이 와요.', reading: '유월' },
  { text: '{七月}에는 시원한 수박을 먹어요.', reading: '칠월' },
  { text: '{八月}에는 바다로 여행을 가요.', reading: '팔월' },
  { text: '{十月}에는 단풍잎이 빨개져요.', reading: '시월' },
  { text: '{十日} 뒤에 방학이에요.', reading: '십일' },
  { text: '줄넘기를 {五十} 번 했어요.', reading: '오십' },
  { text: '증조할머니는 {九十} 살이세요.', reading: '구십' },
  { text: '{金土}에는 할머니 댁에 가요.', reading: '금토' },
  { text: '내 동생은 {男子}예요.', reading: '남자' },
  { text: '우리 반에는 {女子} 친구가 많아요.', reading: '여자' },
  { text: '{父母}님께 편지를 썼어요.', reading: '부모' },
  { text: '우리는 사이좋은 {兄弟}예요.', reading: '형제' },
  { text: '나는 태권도 사범님의 {弟子}예요.', reading: '제자' },
  { text: '{母子}가 손을 잡고 걸어가요.', reading: '모자' },
  { text: '학교 {北門} 앞에서 만나요.', reading: '북문' },
  { text: '비가 많이 와서 {水門}을 열었어요.', reading: '수문' },
  { text: '나침반으로 {東西南北}을 찾아요.', reading: '동서남북' },
  { text: '저기 {門}으로 나가면 놀이터예요.', reading: '문' },
  // 훈음 — 다른 글자가 섞인 낱말은 동그라미 글자만 묻는다
  { text: '다가오는 {火曜日}에는 놀이공원에 가기로 했어요.', reading: '화요일', focus: '火' },
  { text: '어린이집 숙제로 {日記}를 써요.', reading: '일기', focus: '日' },
  { text: '{北極}에는 하얀 곰이 살아요.', reading: '북극', focus: '北' },
  { text: '나는 자랑스러운 {韓國人}이에요.', reading: '한국인', focus: '人' },
  { text: '오늘은 내 {生日}이에요!', reading: '생일', focus: '日' },
  { text: '{火山}에서 뜨거운 용암이 나와요.', reading: '화산', focus: '火' },
  { text: '{水道}를 틀면 물이 나와요.', reading: '수도', focus: '水' },
  { text: '{木手} 아저씨가 의자를 만들었어요.', reading: '목수', focus: '木' },
  { text: '보물 상자에 {黃金}이 가득해요.', reading: '황금', focus: '金' },
  { text: '동생이 {人形}을 안고 자요.', reading: '인형', focus: '人' },
  { text: '{三寸}이 장난감을 사 주셨어요.', reading: '삼촌', focus: '三' },
  { text: '{七夕}은 견우와 직녀가 만나는 날이에요.', reading: '칠석', focus: '七' },
  { text: '달리기에서 {一等}을 했어요!', reading: '일등', focus: '一' },
  { text: '술래가 {八方}을 둘러봐요.', reading: '팔방', focus: '八' },
  { text: '여름에 {東海} 바다에 갔어요.', reading: '동해', focus: '東' },
  { text: '해가 {西山}으로 넘어가요.', reading: '서산', focus: '西' },
  { text: '{南極}에는 펭귄 가족이 살아요.', reading: '남극', focus: '南' },
  { text: '아빠는 할아버지의 {長男}이에요.', reading: '장남', focus: '男' },
  { text: '우리 {國土}를 아끼고 사랑해요.', reading: '국토', focus: '土' },
  { text: '{大門}을 열고 집에 들어왔어요.', reading: '대문', focus: '門' },
  { text: '{四方}이 온통 꽃밭이에요.', reading: '사방', focus: '四' },
  { text: '{二層}에 내 방이 있어요.', reading: '이층', focus: '二' },
];

/** 문장을 낱말 앞 · 낱말 · 낱말 뒤로 나눈다 */
export function splitSentence(text: string): { before: string; word: string; after: string } {
  const m = text.match(/^(.*)\{([^}]+)\}(.*)$/);
  if (!m) throw new Error(`한자어 자리 {…} 가 없어요: ${text}`);
  return { before: m[1], word: m[2], after: m[3] };
}

const isHanja8 = (c: string) => HANJA.some(h => h.char === c);

/** 읽기 문제로 낼 수 있는지 — 8급 글자로만 되어 있고 동그라미 글자가 없을 때 */
export function isReadSentence(s: SheetSentence): boolean {
  return !s.focus && Array.from(splitSentence(s.text).word).every(isHanja8);
}

/** 헷갈리기 쉬운 오답 — 받침 소리가 바뀌는 달 이름 */
const TRAPS: Record<string, string[]> = { 유월: ['육월'], 시월: ['십월'] };

export interface SheetQuestion {
  part: 1 | 2;
  q: HanjaQuestion;
  /** 1부 문장 문제일 때 */
  sentence?: { before: string; word: string; after: string; focus?: string };
  /** 채점 뒤 빨간 펜으로 적어 줄 도움말 — 낱말 속 8급 글자의 훈음 ("火 불 화") */
  hints: string[];
}

export const SHEET_PART1 = 6;
export const SHEET_PART2 = 8;

/** 낱말 속 8급 글자의 훈음 */
function hintsFor(word: string): string[] {
  return Array.from(new Set(Array.from(word))).filter(isHanja8).map(c => `${c} ${hunEum(hanjaOf(c)!)}`);
}

function sentenceQuestion(s: SheetSentence, rand: Rand): SheetQuestion {
  const parts = splitSentence(s.text);
  if (s.focus) {
    const h = hanjaOf(s.focus)!;
    return {
      // 정답이 곧 동그라미 글자의 훈음이니, 도움말은 낱말 속 다른 8급 글자만
      part: 1, sentence: { ...parts, focus: s.focus }, hints: hintsFor(parts.word).filter(x => !x.startsWith(s.focus!)),
      q: {
        kind: 'hunum', char: s.focus, prompt: s.focus, ask: '동그라미 한 한자의 뜻과 소리는?',
        choices: withWrong(hunEum(h), HANJA.map(hunEum), rand), answer: hunEum(h),
      },
    };
  }
  const len = Array.from(parts.word).length;
  // 같은 길이의 다른 읽기를 오답으로 — 한 글자면 다른 글자의 음
  const pool = len === 1
    ? Array.from(new Set(HANJA.map(h => h.eum)))
    : Array.from(new Set([
        ...SENTENCES.filter(isReadSentence).map(x => x.reading),
        ...HANJA.flatMap(h => h.words.filter(isExamWord).map(w => w.reading)),
      ])).filter(r => r.length === s.reading.length);
  const traps = (TRAPS[s.reading] || []).filter(t => t !== s.reading);
  const wrong = [...traps, ...shuffle(pool.filter(r => r !== s.reading && !traps.includes(r)), rand)].slice(0, 3);
  // 같은 길이의 읽기가 모자라면(東西南北) 소리 순서를 바꾼 것으로 채운다
  for (let i = 0; wrong.length < 3 && i < 50; i++) {
    const mixed = shuffle(Array.from(s.reading), rand).join('');
    if (mixed !== s.reading && !wrong.includes(mixed)) wrong.push(mixed);
  }
  return {
    part: 1, sentence: parts, hints: hintsFor(parts.word),
    q: {
      kind: 'reading', char: Array.from(parts.word).find(isHanja8)!, prompt: parts.word,
      ask: '밑줄 친 낱말은 어떻게 읽을까요?', choices: shuffle([s.reading, ...wrong], rand), answer: s.reading,
      word: { hanja: parts.word, reading: s.reading, meaning: '' },
    },
  };
}

/**
 * 시험지 한 장 — 1부 문장 6문제(읽기 3 + 훈음 3) + 2부 8문제.
 * 배운 글자가 10자 미만이면 30자 전체에서 낸다 (모의고사와 같은 기준).
 */
export function makeWorksheet(known: Set<string>, rand: Rand = Math.random): SheetQuestion[] {
  const base = known.size >= 10 ? Array.from(known) : HANJA.map(h => h.char);
  const scope = new Set(base);

  // 1부 — 문장
  const usable = SENTENCES.filter(s => isReadSentence(s)
    ? Array.from(splitSentence(s.text).word).every(c => scope.has(c))
    : !!s.focus && scope.has(s.focus));
  const reads = shuffle(usable.filter(isReadSentence), rand);
  const circles = shuffle(usable.filter(s => !isReadSentence(s)), rand);
  const half = Math.ceil(SHEET_PART1 / 2);
  const picked = [...reads.slice(0, half), ...circles.slice(0, SHEET_PART1 - Math.min(half, reads.length))];
  // 한쪽이 모자라면 다른 쪽에서 채운다
  for (const s of [...reads.slice(half), ...circles]) {
    if (picked.length >= SHEET_PART1) break;
    if (!picked.includes(s)) picked.push(s);
  }
  const part1 = shuffle(picked.slice(0, SHEET_PART1), rand).map(s => sentenceQuestion(s, rand));

  // 2부 — 한자를 보고 정답 고르기 (글자가 겹치지 않게)
  const order: QuizKind[] = ['hunum', 'hunum', 'find', 'hunum', 'reading', 'find', 'hunum', 'reading'];
  const chars = shuffle(base, rand);
  const part2: SheetQuestion[] = [];
  for (let i = 0; part2.length < SHEET_PART2 && i < chars.length; i++) {
    const q = makeQuestion(chars[i], scope, rand, order[part2.length % order.length]);
    const h = hanjaOf(q.char)!;
    part2.push({ part: 2, q, hints: q.word ? hintsFor(q.word.hanja) : [`${h.char} ${hunEum(h)}`] });
  }
  return [...part1, ...part2];
}
