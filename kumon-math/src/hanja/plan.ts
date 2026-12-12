import { HANJA, HANJA_UNITS } from './hanja';
import { SrsMap, pickDue } from '../words/srs';

/** 한 단계(다섯 글자)를 몇 묶음에 나눠 배우는지 — 3자 + (2자 + 복습 1자) */
export const SETS_PER_HANJA_UNIT = 2;
/** 한 묶음에 배우는 글자 수 */
export const CHARS_PER_SET = 3;

/** 30자를 다 배웠는지 (그 뒤로는 복습 묶음) */
export function allUnitsDone(unit: number): boolean {
  return unit >= HANJA_UNITS.length;
}

/**
 * 이번 묶음에 배울 글자.
 *  - 단계의 첫 묶음: 앞 세 글자
 *  - 둘째 묶음: 남은 두 글자 + 복습 한 글자 (지난 글자 중 복습 차례인 것, 없으면 이 단계 첫 글자)
 *  - 30자를 다 배운 뒤: 복습 차례인 글자 셋
 */
export function setChars(unit: number, set: number, srs: SrsMap, today: string): string[] {
  if (allUnitsDone(unit)) return pickDue(srs, HANJA.map(h => h.char), today, CHARS_PER_SET);
  const chars = HANJA_UNITS[unit].chars;
  if (set === 0) return chars.slice(0, CHARS_PER_SET);
  const rest = chars.slice(CHARS_PER_SET);
  const earlier = HANJA_UNITS.slice(0, unit + 1).flatMap(u => u.chars).filter(c => !rest.includes(c) && srs[c]);
  const review = pickDue(srs, earlier, today, 1)[0] ?? chars[0];
  return [...rest, review];
}

/** 묶음 하나를 끝냈을 때 다음 단계·묶음 */
export function nextSet(unit: number, set: number): { unit: number; set: number } {
  if (allUnitsDone(unit)) return { unit, set: 0 };
  return set + 1 >= SETS_PER_HANJA_UNIT ? { unit: unit + 1, set: 0 } : { unit, set: set + 1 };
}
