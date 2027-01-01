import { useCallback, useState } from 'react';
import { SrsMap, applyResult, seenEntry, MAX_BOX } from '../words/srs';
import { isoToday } from '../words/dates';
import { logDay } from '../words/log';
import { setChars, nextSet, CHARS_PER_SET } from '../hanja/plan';

const KEY = 'hanja_progress';

export type HanjaPhase = 'learn' | 'quiz' | 'done';

export interface HanjaProgress {
  /** 지금 배우는 단계 (0부터, 6이면 30자를 다 배운 것) */
  unit: number;
  /** 그 단계에서 몇 번째 묶음인지 */
  set: number;
  /** 묶음 번호 — 쿠폰을 같은 묶음으로 두 번 받지 않게 */
  round: number;
  phase: HanjaPhase;
  /** 이번 묶음의 글자 (묶음을 시작할 때 정해진다) */
  chars: string[];
  /** 이번 묶음에서 몇 글자째 보고 있는지 */
  step: number;
  /** 아직 맞혀야 할 문제 번호 — 틀린 문제는 뒤로 다시 넣는다 */
  queue: number[];
  results: boolean[];
  /** 글자마다 복습 상자 */
  srs: SrsMap;
  /** 쿠폰을 받은 묶음 번호 */
  rewardedRound: number;
  /** 모의고사 최고 점수(맞힌 수)와 합격한 날 */
  mockBest: number;
  mockPassed: string;
}

const fresh = (): number[] => Array.from({ length: CHARS_PER_SET }, (_, i) => i);

function initial(): HanjaProgress {
  return {
    unit: 0, set: 0, round: 0, phase: 'learn', chars: setChars(0, 0, {}, isoToday()), step: 0,
    queue: fresh(), results: [], srs: {}, rewardedRound: -1, mockBest: 0, mockPassed: '',
  };
}

function load(): HanjaProgress {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const s = { ...initial(), ...JSON.parse(raw) } as HanjaProgress;
      if (!Array.isArray(s.chars) || !s.chars.length) s.chars = setChars(s.unit, s.set, s.srs, isoToday());
      return s;
    }
  } catch {}
  return initial();
}

function persist(next: HanjaProgress) {
  try { localStorage.setItem(KEY, JSON.stringify(next)); } catch {}
}

/** 한자 진도 — 단계(주제별 다섯 글자)를 두 묶음에 나눠 배운다 */
export function useHanjaProgress() {
  const [progress, setProgress] = useState<HanjaProgress>(load);

  const apply = useCallback((fn: (p: HanjaProgress) => HanjaProgress) => {
    setProgress(prev => { const next = fn(prev); persist(next); return next; });
  }, []);

  /** 글자 하나를 다 봤다 (그림 이야기 + 따라 쓰기) — 처음 보는 글자는 복습 상자에 넣는다 */
  const learnNext = useCallback(() => apply(p => {
    const c = p.chars[p.step];
    const srs = c && !p.srs[c] ? { ...p.srs, [c]: seenEntry(isoToday()) } : p.srs;
    if (c && !p.srs[c]) logDay('newWords');
    const step = p.step + 1;
    return { ...p, srs, step, phase: step >= p.chars.length ? 'quiz' : 'learn' };
  }), [apply]);

  /** 문제 하나를 풀었다 */
  const answer = useCallback((correct: boolean, char: string, firstTry: boolean) => apply(p => {
    const [cur, ...rest] = p.queue;
    const queue = correct || cur === undefined ? rest : [...rest, cur];
    let srs = p.srs;
    if (firstTry) {
      srs = { ...p.srs, [char]: applyResult(p.srs[char], correct, isoToday()) };
      logDay(correct ? 'right' : 'wrong');
      if (srs[char].box === MAX_BOX && (p.srs[char]?.box ?? 0) < MAX_BOX) logDay('mastered');
    }
    return { ...p, queue, srs, results: [...p.results, correct], phase: queue.length ? 'quiz' : 'done' };
  }), [apply]);

  /** 쿠폰을 받았다고 적는다 */
  const markRewarded = useCallback(() => apply(p => ({ ...p, rewardedRound: p.round })), [apply]);

  /** 다음 묶음 시작 — 단계가 오른다 */
  const nextRound = useCallback(() => apply(p => {
    const n = nextSet(p.unit, p.set);
    return {
      ...p, ...n, round: p.round + 1, phase: 'learn', step: 0, queue: fresh(), results: [],
      chars: setChars(n.unit, n.set, p.srs, isoToday()),
    };
  }), [apply]);

  /** 모의고사 점수 */
  const recordMock = useCallback((score: number, passed: boolean) => apply(p => ({
    ...p, mockBest: Math.max(p.mockBest, score), mockPassed: passed ? isoToday() : p.mockPassed,
  })), [apply]);

  /** 단계를 직접 고른다 */
  const chooseUnit = useCallback((unit: number) => apply(p => ({
    ...p, unit, set: 0, round: p.round + 1, phase: 'learn', step: 0, queue: fresh(), results: [],
    chars: setChars(unit, 0, p.srs, isoToday()),
  })), [apply]);

  return { progress, learnNext, answer, markRewarded, nextRound, recordMock, chooseUnit };
}
