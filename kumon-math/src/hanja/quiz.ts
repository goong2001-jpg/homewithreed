import { HANJA, Hanja, PAIRS, hanjaOf, hunEum, isExamWord, HanjaWord } from './hanja';

/**
 * 한자 문제 — 대한검정회 8급 객관식 유형을 따른다.
 *  - hunum  : 한자를 보고 훈음 고르기        (土 → ① 흙 토 …)
 *  - find   : 훈음을 보고/듣고 한자 고르기    (흙 토 → ① 土 …)
 *  - reading: 한자 단어 읽기(독음)           (父母 → ① 부모 …)
 *  - pair   : 반대·짝꿍 글자 고르기          (父 ↔ ? → ① 母 …)
 */
export type QuizKind = 'hunum' | 'find' | 'reading' | 'pair';

export interface HanjaQuestion {
  kind: QuizKind;
  /** 이 문제로 익히는 글자 (복습 상자에 반영한다) */
  char: string;
  /** 문제에 크게 보여줄 것 */
  prompt: string;
  /** 문제 설명 */
  ask: string;
  choices: string[];
  answer: string;
  /** 읽기 문제의 단어 (뜻을 보여준다) */
  word?: HanjaWord;
}

/** 0 이상 1 미만 난수 — 시험에서는 Math.random, 테스트에서는 고정값을 넣는다 */
export type Rand = () => number;

export function shuffle<T>(items: T[], rand: Rand): T[] {
  const a = items.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** 정답 하나와 겹치지 않는 오답 셋 */
export function withWrong(answer: string, pool: string[], rand: Rand): string[] {
  const wrong = shuffle(Array.from(new Set(pool.filter(p => p !== answer))), rand).slice(0, 3);
  return shuffle([answer, ...wrong], rand);
}

export function pairOf(char: string): string | undefined {
  const p = PAIRS.find(([a, b]) => a === char || b === char);
  return p ? (p[0] === char ? p[1] : p[0]) : undefined;
}

/** 이 글자로 읽기 문제를 낼 수 있는 단어 (아는 글자로만 된 8급 단어) */
function examWords(char: string, known: Set<string>): HanjaWord[] {
  const h = hanjaOf(char);
  if (!h) return [];
  return h.words.filter(w => isExamWord(w) && Array.from(w.hanja).every(c => known.has(c)));
}

/** 이 글자로 낼 수 있는 문제 유형 */
export function kindsFor(char: string, known: Set<string>): QuizKind[] {
  const kinds: QuizKind[] = ['hunum', 'find'];
  if (examWords(char, known).length) kinds.push('reading');
  const p = pairOf(char);
  if (p && known.has(p)) kinds.push('pair');
  return kinds;
}

/** 한 문제 만들기. kind 를 주지 않으면 낼 수 있는 유형 중에서 고른다 */
export function makeQuestion(char: string, known: Set<string>, rand: Rand = Math.random, kind?: QuizKind): HanjaQuestion {
  const h = hanjaOf(char) as Hanja;
  const kinds = kindsFor(char, known);
  const k = kind && kinds.includes(kind) ? kind : kinds[Math.floor(rand() * kinds.length)];
  const all = HANJA.map(x => x.char);

  if (k === 'find') {
    return { kind: k, char, prompt: hunEum(h), ask: '알맞은 한자를 고르세요', choices: withWrong(char, all, rand), answer: char };
  }
  if (k === 'reading') {
    const words = examWords(char, known);
    const w = words[Math.floor(rand() * words.length)];
    // 오답: 다른 단어들의 읽기 + 같은 글자로 만든 엉뚱한 읽기
    const readings = HANJA.flatMap(x => x.words.filter(isExamWord).map(y => y.reading));
    return {
      kind: k, char, prompt: w.hanja, ask: '이 낱말은 어떻게 읽을까요?',
      choices: withWrong(w.reading, readings, rand), answer: w.reading, word: w,
    };
  }
  if (k === 'pair') {
    const p = pairOf(char) as string;
    return { kind: k, char, prompt: `${char} ↔ ?`, ask: `${hunEum(h)}의 반대·짝꿍 글자는?`, choices: withWrong(p, all, rand), answer: p };
  }
  return {
    kind: 'hunum', char, prompt: char, ask: '이 한자의 뜻과 소리는?',
    choices: withWrong(hunEum(h), HANJA.map(hunEum), rand), answer: hunEum(h),
  };
}

/** 오늘 배운 글자마다 한 문제씩 — 같은 유형만 나오지 않게 돌아가며 낸다 */
export function questionsFor(chars: string[], known: Set<string>, rand: Rand = Math.random): HanjaQuestion[] {
  const order: QuizKind[] = ['hunum', 'find', 'reading', 'pair'];
  const start = Math.floor(rand() * order.length);
  return chars.map((c, i) => {
    const kinds = kindsFor(c, known);
    const want = order[(start + i) % order.length];
    return makeQuestion(c, known, rand, kinds.includes(want) ? want : kinds[i % kinds.length]);
  });
}

/** 모의고사 문제 수와 합격선 (연습용) */
export const MOCK_COUNT = 25;
export const MOCK_PASS = 0.7;

/**
 * 모의고사 — 실제 시험처럼 여러 유형을 섞는다.
 * 배운 글자가 적으면(10자 미만) 30자 전체에서 낸다.
 */
export function mockExam(known: Set<string>, rand: Rand = Math.random, count = MOCK_COUNT): HanjaQuestion[] {
  const base = known.size >= 10 ? Array.from(known) : HANJA.map(h => h.char);
  const scope = new Set(base);
  const out: HanjaQuestion[] = [];
  let pool: string[] = [];
  const order: QuizKind[] = ['hunum', 'find', 'hunum', 'reading', 'find', 'pair'];
  for (let i = 0; out.length < count && i < count * 4; i++) {
    if (!pool.length) pool = shuffle(base, rand);
    const c = pool.pop() as string;
    const kinds = kindsFor(c, scope);
    const want = order[i % order.length];
    out.push(makeQuestion(c, scope, rand, kinds.includes(want) ? want : 'hunum'));
  }
  return out;
}
