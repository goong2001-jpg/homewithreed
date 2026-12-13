import { HANJA, hunEum } from './hanja';
import { SENTENCES, SHEET_PART1, SHEET_PART2, isReadSentence, makeWorksheet, splitSentence } from './worksheet';

/** 고정된 난수 — 같은 시험지가 나오게 */
function seeded(seed: number) {
  let s = seed;
  return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
}
const ALL = new Set(HANJA.map(h => h.char));
const is8 = (c: string) => ALL.has(c);

describe('시험지 문장', () => {
  test('문장마다 한자어 자리가 하나 있고, 읽기 글자 수가 한자 수와 같다', () => {
    for (const s of SENTENCES) {
      expect(s.text.match(/\{/g)).toHaveLength(1);
      const { word } = splitSentence(s.text);
      expect(Array.from(s.reading)).toHaveLength(Array.from(word).length);
    }
  });

  test('동그라미 글자는 8급 글자이고 낱말 안에 있다', () => {
    for (const s of SENTENCES.filter(x => x.focus)) {
      expect(is8(s.focus!)).toBe(true);
      expect(splitSentence(s.text).word).toContain(s.focus);
    }
  });

  test('동그라미 없는 문장은 8급 글자로만 된 낱말이다', () => {
    for (const s of SENTENCES.filter(x => !x.focus)) {
      expect(isReadSentence(s)).toBe(true);
    }
  });

  test('같은 낱말이 두 번 나오지 않는다', () => {
    const words = SENTENCES.map(s => splitSentence(s.text).word);
    expect(new Set(words).size).toBe(words.length);
  });
});

describe('시험지 한 장', () => {
  test.each([1, 2, 3, 42, 777])('문제 수·보기·정답이 맞다 (seed %i)', seed => {
    const sheet = makeWorksheet(new Set(), seeded(seed));
    expect(sheet).toHaveLength(SHEET_PART1 + SHEET_PART2);
    expect(sheet.filter(s => s.part === 1)).toHaveLength(SHEET_PART1);
    for (const { q } of sheet) {
      expect(q.choices).toContain(q.answer);
      expect(new Set(q.choices).size).toBe(q.choices.length);
      expect(q.choices.length).toBeGreaterThanOrEqual(4);
    }
    // 1부는 읽기와 훈음이 섞인다
    const kinds = sheet.filter(s => s.part === 1).map(s => s.q.kind);
    expect(kinds).toContain('reading');
    expect(kinds).toContain('hunum');
    // 2부는 글자가 겹치지 않는다
    const part2 = sheet.filter(s => s.part === 2).map(s => s.q.char);
    expect(new Set(part2).size).toBe(part2.length);
  });

  test('동그라미 문제의 정답은 그 글자의 훈음이다', () => {
    const sheet = makeWorksheet(new Set(), seeded(5));
    for (const sq of sheet.filter(s => s.sentence?.focus)) {
      expect(sq.q.answer).toBe(hunEum(HANJA.find(h => h.char === sq.sentence!.focus)!));
    }
  });

  test('문장 속 유월·시월은 헷갈리는 오답(육월·십월)이 보기에 있다', () => {
    for (let seed = 1; seed < 200; seed++) {
      for (const { q } of makeWorksheet(new Set(), seeded(seed)).filter(s => s.part === 1)) {
        if (q.answer === '유월') expect(q.choices).toContain('육월');
        if (q.answer === '시월') expect(q.choices).toContain('십월');
      }
    }
  });

  test('배운 글자가 10자 이상이면 그 글자로만 낸다', () => {
    const known = new Set(['一', '二', '三', '四', '五', '六', '七', '八', '九', '十']);
    for (let seed = 1; seed < 30; seed++) {
      for (const sq of makeWorksheet(known, seeded(seed))) {
        if (sq.sentence?.focus) expect(known.has(sq.sentence.focus)).toBe(true);
        else if (sq.sentence) Array.from(sq.sentence.word).forEach(c => expect(known.has(c)).toBe(true));
        else expect(known.has(sq.q.char)).toBe(true);
      }
    }
  });
});
