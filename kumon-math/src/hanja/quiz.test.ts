import { HANJA, HANJA_UNITS, PAIRS, hanjaOf, isExamWord } from './hanja';
import { makeQuestion, questionsFor, mockExam, kindsFor, pairOf, MOCK_COUNT } from './quiz';
import strokes from './strokes.json';

/** 늘 같은 순서로 나오는 난수 — 테스트용 */
function seeded(seed = 7) {
  let s = seed;
  return () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; };
}

const OFFICIAL = '九金南男女東六母木門父北四三西水十五月二人日一子弟七土八兄火';

describe('8급 한자 자료', () => {
  it('대한검정회 8급 30자와 같다', () => {
    expect(HANJA).toHaveLength(30);
    expect(HANJA.map(h => h.char).sort().join('')).toBe(Array.from(OFFICIAL).sort().join(''));
  });

  it('표제훈음이 공식 표와 같다', () => {
    const want: Record<string, string> = {
      九: '아홉 구', 金: '쇠 금', 南: '남녘 남', 男: '사내 남', 女: '여자 녀', 東: '동녘 동', 六: '여섯 륙',
      母: '어머니 모', 木: '나무 목', 門: '문 문', 父: '아버지 부', 北: '북녘 북', 四: '넉 사', 三: '석 삼',
      西: '서녘 서', 水: '물 수', 十: '열 십', 五: '다섯 오', 月: '달 월', 二: '두 이', 人: '사람 인',
      日: '날 일', 一: '한 일', 子: '아들 자', 弟: '아우 제', 七: '일곱 칠', 土: '흙 토', 八: '여덟 팔',
      兄: '맏 형', 火: '불 화',
    };
    for (const h of HANJA) expect(`${h.hun} ${h.eum}`).toBe(want[h.char]);
  });

  it('단계 6개가 30자를 한 번씩 나눠 갖는다', () => {
    const all = HANJA_UNITS.flatMap(u => u.chars);
    expect(all).toHaveLength(30);
    expect(new Set(all).size).toBe(30);
  });

  it('글자마다 그림·선 그림·이야기·활용 단어가 있고, 획순 자료가 있다', () => {
    for (const h of HANJA) {
      expect(h.pic.length).toBeGreaterThan(20);
      expect(h.old).toContain('old-stroke');
      expect(h.story.length).toBeGreaterThan(10);
      expect(h.words.length).toBeGreaterThan(0);
      expect(h.words[0].hanja).toContain(h.char);
      expect((strokes as Record<string, { strokes: string[] }>)[h.char].strokes.length).toBeGreaterThan(0);
    }
  });

  it('짝꿍 글자는 모두 8급 글자다', () => {
    for (const [a, b] of PAIRS) { expect(hanjaOf(a)).toBeTruthy(); expect(hanjaOf(b)).toBeTruthy(); }
    expect(pairOf('父')).toBe('母');
    expect(pairOf('北')).toBe('南');
    expect(pairOf('一')).toBeUndefined();
  });

  it('8급 글자로만 된 단어가 거의 모든 글자에 있다 (읽기 문제용)', () => {
    const withWord = HANJA.filter(h => h.words.some(isExamWord)).length;
    expect(withWord).toBeGreaterThanOrEqual(28);
  });
});

describe('한자 문제', () => {
  const all = new Set(HANJA.map(h => h.char));

  it('보기는 4개, 정답이 하나 들어 있고 겹치지 않는다', () => {
    const r = seeded();
    for (const h of HANJA) {
      for (const k of kindsFor(h.char, all)) {
        const q = makeQuestion(h.char, all, r, k);
        expect(q.kind).toBe(k);
        expect(q.choices).toHaveLength(4);
        expect(new Set(q.choices).size).toBe(4);
        expect(q.choices).toContain(q.answer);
      }
    }
  });

  it('훈음 문제와 한자 찾기 문제', () => {
    const r = seeded();
    expect(makeQuestion('土', all, r, 'hunum')).toMatchObject({ prompt: '土', answer: '흙 토' });
    expect(makeQuestion('土', all, r, 'find')).toMatchObject({ prompt: '흙 토', answer: '土' });
  });

  it('읽기·짝꿍 문제는 아는 글자로만 낸다', () => {
    const known = new Set(['父']);
    expect(kindsFor('父', known)).toEqual(['hunum', 'find']);
    const both = new Set(['父', '母']);
    expect(kindsFor('父', both)).toEqual(['hunum', 'find', 'reading', 'pair']);
    const q = makeQuestion('父', both, seeded(), 'reading');
    expect(q.prompt).toBe('父母');
    expect(q.answer).toBe('부모');
  });

  it('오늘 배운 글자마다 한 문제, 유형이 섞인다', () => {
    const qs = questionsFor(['父', '母', '兄'], new Set(['父', '母', '兄']), seeded(3));
    expect(qs.map(q => q.char)).toEqual(['父', '母', '兄']);
    expect(new Set(qs.map(q => q.kind)).size).toBeGreaterThan(1);
  });

  it('모의고사는 25문제, 배운 글자가 적으면 30자 전체에서 낸다', () => {
    const few = mockExam(new Set(['一', '二']), seeded());
    expect(few).toHaveLength(MOCK_COUNT);
    expect(new Set(few.map(q => q.char)).size).toBeGreaterThan(10);
    const many = mockExam(new Set(['一', '二', '三', '四', '五', '六', '七', '八', '九', '十']), seeded());
    expect(many.every(q => '一二三四五六七八九十'.includes(q.char))).toBe(true);
  });
});

describe('소리가 바뀌는 낱말', () => {
  test('유월·시월은 오늘 공부·모의고사 문제의 정답에도 보기에도 나오지 않는다', () => {
    const all = new Set(HANJA.map(h => h.char));
    for (let i = 0; i < 300; i++) {
      for (const q of [...mockExam(all), ...questionsFor(['六', '十', '月'], all)]) {
        for (const t of [q.answer, ...q.choices]) expect(['유월', '시월']).not.toContain(t);
      }
    }
  });
});
