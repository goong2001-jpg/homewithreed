import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useHanjaProgress } from '../hooks/useHanjaProgress';
import { useWordProgress, COUPONS_FOR_PERFECT } from '../hooks/useWordProgress';
import { useGameState } from '../hooks/useGameState';
import { useMissions } from '../hooks/useMissions';
import { useStreak } from '../hooks/useStreak';
import { useSettings } from '../hooks/useSettings';
import { HANJA_UNITS, hanjaOf, hunEum, Hanja } from '../hanja/hanja';
import { HanjaQuestion, questionsFor, mockExam, MOCK_COUNT, MOCK_PASS } from '../hanja/quiz';
import { allUnitsDone, SETS_PER_HANJA_UNIT } from '../hanja/plan';
import HanjaStory, { HANJA_FONT } from '../hanja/HanjaStory';
import HanjaTrace from '../hanja/HanjaTrace';
import VoiceHelp from '../hanja/VoiceHelp';
import { HANJA_ONLY } from '../edition';
import Worksheet from '../hanja/Worksheet';
import { SHEET_PART1, SHEET_PART2 } from '../hanja/worksheet';
import { drawCoupon, CouponKind } from '../words/coupons';
import { MAX_BOX } from '../words/srs';
import { isoToday } from '../words/dates';
import { touchActivity } from '../words/studyTime';
import { speakKo } from '../alphabet/speech';
import { playClick, playCorrect, playStreak, playWrong } from '../utils/sounds';

type View = 'today' | 'cards' | 'mock' | 'sheet';

const card: React.CSSProperties = {
  background: 'white', borderRadius: 24, padding: '18px 14px', width: '100%', maxWidth: 380,
  textAlign: 'center', boxShadow: '0 8px 30px rgba(0,0,0,0.12)', boxSizing: 'border-box',
};
const bigBtn = (on = true): React.CSSProperties => ({
  width: '100%', padding: '14px 0', borderRadius: 16, border: 'none',
  background: on ? 'linear-gradient(135deg,#667eea,#764ba2)' : '#ddd', color: 'white',
  fontSize: 16, fontWeight: 900, cursor: on ? 'pointer' : 'default', fontFamily: 'inherit',
});
const lineBtn = (color = '#7c4dff'): React.CSSProperties => ({
  flex: 1, padding: '12px 0', borderRadius: 14, border: `2px solid ${color}`, background: 'white',
  color, fontSize: 15, fontWeight: 800, cursor: 'pointer', fontFamily: 'inherit',
});

/** 한자가 들어간 보기는 명조체로 크게 */
function hasHanja(s: string): boolean {
  return /[一-鿿]/.test(s);
}

/** 문제 한 개 — 고르면 바로 맞았는지 보여준다 */
function QuestionCard({ q, onAnswer, tag }: {
  q: HanjaQuestion;
  /** 맞았는지 알려 주면, 화면이 피드백을 보여 준 뒤 부른다 */
  onAnswer: (correct: boolean) => void;
  tag?: string;
}) {
  const [picked, setPicked] = useState<string | null>(null);
  useEffect(() => {
    setPicked(null);
    // 한자 찾기·짝꿍은 문제를 읽어 준다
    if (q.kind === 'find') { const t = setTimeout(() => speakKo(q.prompt), 300); return () => clearTimeout(t); }
  }, [q]);

  const choose = (c: string) => {
    if (picked) return;
    touchActivity();
    setPicked(c);
    const ok = c === q.answer;
    if (ok) playCorrect(); else { playWrong(); const h = hanjaOf(q.char); if (h) setTimeout(() => speakKo(hunEum(h)), 400); }
    setTimeout(() => onAnswer(ok), ok ? 900 : 2200);
  };

  const big = hasHanja(q.prompt);
  return (
    <div>
      {tag && <div style={{ fontSize: 12, fontWeight: 800, color: '#8a7a9a', marginBottom: 4 }}>{tag}</div>}
      <div style={{ fontSize: 14, fontWeight: 900, color: '#a35f12', marginBottom: 6 }}>{q.ask}</div>
      <div style={{
        fontSize: big ? 84 : 34, fontWeight: big ? 400 : 900, fontFamily: big ? HANJA_FONT : 'inherit',
        color: '#3b2f4a', lineHeight: 1.2, margin: '4px 0 12px',
      }}>
        {q.prompt}
        {q.kind === 'find' && (
          <button onClick={() => { playClick(); speakKo(q.prompt); }} aria-label="다시 듣기" style={{
            marginLeft: 8, border: 'none', background: 'none', fontSize: 22, cursor: 'pointer', verticalAlign: 'middle',
          }}>🔊</button>
        )}
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
        {q.choices.map((c, i) => {
          const right = picked && c === q.answer;
          const wrong = picked === c && c !== q.answer;
          return (
            <button key={c} onClick={() => choose(c)} style={{
              padding: hasHanja(c) ? '8px 0' : '14px 4px', borderRadius: 16, fontFamily: hasHanja(c) ? HANJA_FONT : 'inherit',
              fontSize: hasHanja(c) ? 44 : 19, fontWeight: hasHanja(c) ? 400 : 900, color: '#3b2f4a',
              border: `3px solid ${right ? '#27ae60' : wrong ? '#e74c3c' : '#e6e1f5'}`,
              background: right ? '#eafaf1' : wrong ? '#fdecea' : 'white', cursor: picked ? 'default' : 'pointer',
            }}>
              <span style={{ fontSize: 13, color: '#b9a6e8', marginRight: 4, fontFamily: 'inherit', fontWeight: 900 }}>{'①②③④'[i]}</span>{c}
            </button>
          );
        })}
      </div>
      {picked && picked !== q.answer && (
        <div style={{ marginTop: 10, fontSize: 15, fontWeight: 800, color: '#e74c3c' }}>
          아쉬워! 정답은 <span style={{ fontFamily: hasHanja(q.answer) ? HANJA_FONT : 'inherit' }}>{q.answer}</span>
          {q.word && <span style={{ color: '#888' }}> ({q.word.meaning})</span>}
          <div style={{ fontSize: 13, color: '#a35f12', marginTop: 2 }}>조금 뒤에 다시 나와요. 기억해 둬! 🧠</div>
        </div>
      )}
      {picked === q.answer && q.word && (
        <div style={{ marginTop: 10, fontSize: 14, fontWeight: 800, color: '#27ae60' }}>⭕ {q.word.hanja} = {q.word.meaning}</div>
      )}
    </div>
  );
}

/** 한자 카드 하나를 크게 — 그림 이야기 + 따라 쓰기 */
function CardModal({ h, onClose }: { h: Hanja; onClose: () => void }) {
  const [tab, setTab] = useState<'story' | 'write'>('story');
  return (
    <div style={{
      position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.55)', zIndex: 150, padding: 12,
      display: 'flex', alignItems: 'center', justifyContent: 'center',
    }}>
      <div style={{ ...card, maxHeight: '94vh', overflowY: 'auto', position: 'relative' }}>
        <button onClick={() => { playClick(); onClose(); }} aria-label="닫기" style={{
          position: 'absolute', right: 10, top: 10, width: 34, height: 34, borderRadius: '50%', border: 'none',
          background: 'rgba(0,0,0,0.08)', fontSize: 16, fontWeight: 900, cursor: 'pointer',
        }}>✕</button>
        <div style={{ display: 'flex', gap: 6, justifyContent: 'center', marginBottom: 10 }}>
          {(['story', 'write'] as const).map(t => (
            <button key={t} onClick={() => { playClick(); setTab(t); }} style={{
              padding: '7px 14px', borderRadius: 12, border: 'none', fontSize: 13, fontWeight: 900, cursor: 'pointer',
              fontFamily: 'inherit', background: tab === t ? '#7c4dff' : '#f2f0fa', color: tab === t ? 'white' : '#7c4dff',
            }}>{t === 'story' ? '🖼️ 그림 이야기' : '✍️ 따라 쓰기'}</button>
          ))}
        </div>
        {tab === 'story' ? <HanjaStory h={h} /> : <HanjaTrace char={h.char} />}
      </div>
    </div>
  );
}

/** 모의고사 */
function MockExam({ known, name, onFinish, onClose }: {
  known: Set<string>; name: string;
  onFinish: (score: number, passed: boolean) => void;
  onClose: () => void;
}) {
  const [qs] = useState(() => mockExam(known));
  const [idx, setIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [wrongs, setWrongs] = useState<HanjaQuestion[]>([]);
  const [start] = useState(() => Date.now());
  const [reported, setReported] = useState(false);
  const done = idx >= qs.length;
  const passed = score >= Math.ceil(qs.length * MOCK_PASS);

  useEffect(() => {
    if (done && !reported) { setReported(true); if (passed) playStreak(); onFinish(score, passed); }
  }, [done, reported, passed, score, onFinish]);

  if (done) {
    const mins = Math.max(1, Math.round((Date.now() - start) / 60000));
    return (
      <div style={card}>
        <div style={{ fontSize: 54 }}>{passed ? '🏅' : '💪'}</div>
        <div style={{ fontSize: 22, fontWeight: 900, color: passed ? '#27ae60' : '#e67e22' }}>
          {score} / {qs.length} 맞혔어요
        </div>
        <div style={{ fontSize: 13, color: '#888', fontWeight: 700, margin: '4px 0 12px' }}>
          {mins}분 걸렸어요 · 합격선 {Math.ceil(qs.length * MOCK_PASS)}개 (연습용)
        </div>
        {passed && (
          <div style={{
            background: 'linear-gradient(160deg,#fffbe6,#fff1c9)', borderRadius: 18, padding: '16px 12px', marginBottom: 12,
            border: '4px double #e0b040',
          }}>
            <div style={{ fontSize: 34 }}>🎓</div>
            <div style={{ fontSize: 19, fontWeight: 900, color: '#8a5a00' }}>한자 8급 모의고사 합격</div>
            <div style={{ fontSize: 14, fontWeight: 800, color: '#6b5b3a', marginTop: 4, lineHeight: 1.5 }}>
              {name ? `${name}은(는) ` : ''}8급 한자를 아주 잘 알아요.<br />진짜 시험도 자신 있게! 👏
            </div>
            <div style={{ fontSize: 12, fontWeight: 700, color: '#a08a5a', marginTop: 6 }}>{isoToday()} · 요정 선생님 🧚</div>
          </div>
        )}
        {wrongs.length > 0 && (
          <div style={{ background: '#fff5f5', borderRadius: 14, padding: '10px 12px', marginBottom: 12, textAlign: 'left' }}>
            <div style={{ fontSize: 13, fontWeight: 900, color: '#e74c3c', marginBottom: 6 }}>틀린 문제 다시 보기</div>
            {wrongs.map((q, i) => {
              const h = hanjaOf(q.char);
              return (
                <div key={i} style={{ fontSize: 14, fontWeight: 800, color: '#44405e', padding: '2px 0' }}>
                  <span style={{ fontFamily: HANJA_FONT, fontSize: 20 }}>{q.char}</span> {h && hunEum(h)}
                  {q.word && <span style={{ color: '#999' }}> · {q.word.hanja} {q.word.reading}</span>}
                </div>
              );
            })}
          </div>
        )}
        <button onClick={() => { playClick(); onClose(); }} style={bigBtn()}>닫기</button>
      </div>
    );
  }

  const q = qs[idx];
  return (
    <div style={card}>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, fontWeight: 900, color: '#44405e', marginBottom: 6 }}>
        <span>📝 8급 모의고사</span><span>{idx + 1} / {qs.length}</span>
      </div>
      <div style={{ background: '#eee', borderRadius: 99, height: 8, overflow: 'hidden', marginBottom: 12 }}>
        <div style={{ width: `${(idx / qs.length) * 100}%`, height: '100%', background: 'linear-gradient(90deg,#667eea,#764ba2)' }} />
      </div>
      <QuestionCard key={idx} q={q} onAnswer={ok => {
        if (ok) setScore(s => s + 1); else setWrongs(w => [...w, q]);
        setIdx(i => i + 1);
      }} />
      <button onClick={() => { playClick(); onClose(); }} style={{
        marginTop: 14, border: 'none', background: 'none', color: '#999', fontSize: 13, fontWeight: 800,
        cursor: 'pointer', fontFamily: 'inherit',
      }}>그만 볼래요</button>
    </div>
  );
}

/**
 * 🈶 한자 — 대한검정회 8급 30자.
 * 오늘 공부: 세 글자를 그림 이야기 → 따라 쓰기로 배우고, 시험 유형 문제 3개를 푼다. 다 맞히면 쿠폰.
 * 한자 카드: 30자를 모아 보고, 아무 글자나 다시 볼 수 있다.
 * 모의고사: 시험처럼 25문제.
 * 시험지: 공책 모양 한 장(문장 속 한자어 + 한자 보고 고르기)을 다 풀고 빨간 펜으로 채점.
 */
export default function HanjaScreen() {
  const { progress, learnNext, answer, markRewarded, nextRound, recordMock, chooseUnit } = useHanjaProgress();
  const { earnHanjaCoupons, hanjaCouponsLeft } = useWordProgress();
  const { gameState, addPoints } = useGameState();
  const { bump } = useMissions();
  const { markActive } = useStreak();
  const { settings, change: changeSettings } = useSettings();
  const [view, setView] = useState<View>('today');
  const [part, setPart] = useState<'story' | 'write'>('story');
  const [openCard, setOpenCard] = useState<Hanja | null>(null);
  const [mockOpen, setMockOpen] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [drawn, setDrawn] = useState<CouponKind[]>([]);
  const [showUnits, setShowUnits] = useState(false);

  // 지금까지 본 글자 + 오늘 글자 — 문제는 아는 글자로만 낸다
  const known = useMemo(() => new Set([...Object.keys(progress.srs), ...progress.chars]), [progress.srs, progress.chars]);
  const qs = useMemo(
    () => questionsFor(progress.chars, known),
    // 묶음마다 한 번만 만든다 (풀면서 상자가 바뀌어도 문제는 그대로)
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [progress.round, progress.chars.join('')],
  );
  const firstTry = progress.results.length < qs.length;
  const perfect = progress.phase === 'done' && progress.results.every(Boolean);
  const mastered = Object.values(progress.srs).filter(e => e.box >= MAX_BOX - 1).length;
  const seenCount = Object.keys(progress.srs).length;
  const unit = HANJA_UNITS[Math.min(progress.unit, HANJA_UNITS.length - 1)];
  const reviewMode = allUnitsDone(progress.unit);
  const char = hanjaOf(progress.chars[Math.min(progress.step, progress.chars.length - 1)]);

  // 묶음이 바뀌면 뽑은 쿠폰과 보던 화면을 치운다
  useEffect(() => { setDrawn([]); setPart('story'); }, [progress.round]);
  useEffect(() => { setPart('story'); }, [progress.step]);

  // 묶음을 끝냈을 때 한 번 — 오늘 미션(추천 순서) 체크
  useEffect(() => {
    if (progress.phase === 'done') { bump('hanja'); playStreak(); }
  }, [progress.phase, progress.round]); // eslint-disable-line react-hooks/exhaustive-deps

  const next = useCallback(() => {
    playClick();
    addPoints(1);
    markActive();
    learnNext();
  }, [addPoints, markActive, learnNext]);

  const onAnswer = useCallback((ok: boolean, c: string) => {
    markActive();
    if (ok) addPoints(2);
    answer(ok, c, firstTry);
  }, [markActive, addPoints, answer, firstTry]);

  const couponCount = perfect ? COUPONS_FOR_PERFECT : 1;
  // 친구용 한자 배포판에는 우리 집 보상 쿠폰이 없다 (칭찬 도장만)
  const canDraw = !HANJA_ONLY && progress.phase === 'done' && progress.rewardedRound !== progress.round && hanjaCouponsLeft > 0 && !drawn.length;
  const draw = () => {
    const prizes = Array.from({ length: couponCount }, () => drawCoupon());
    if (earnHanjaCoupons(prizes.map(p => p.id))) { setDrawn(prizes); markRewarded(); playStreak(); }
  };

  return (
    <div style={{
      minHeight: '100vh',
      background: 'linear-gradient(160deg,#fff1e6 0%,#f3e5ff 50%,#e0f2f1 100%)',
      display: 'flex', flexDirection: 'column', alignItems: 'center',
      padding: '14px 16px 40px', fontFamily: "'Nunito','Noto Sans KR',sans-serif",
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%', maxWidth: 380, marginBottom: 6 }}>
        <div>
          <div style={{ fontSize: 21, fontWeight: 900, color: '#44405e' }}>🈶 한자 8급</div>
          <div style={{ fontSize: 11, fontWeight: 800, color: '#8a7a9a' }}>대한검정회 · 본 글자 {seenCount} / 30 · 잘 아는 글자 {mastered}</div>
        </div>
        <div style={{ background: 'white', borderRadius: 14, padding: '7px 12px', fontSize: 14, fontWeight: 800, color: '#f39c12', boxShadow: '0 3px 10px rgba(0,0,0,0.1)' }}>
          ⭐ {gameState.points}
        </div>
      </div>

      {/* 친구용 배포판: 이름을 직접 적는다 (시험지·모의고사 합격장에 들어간다) */}
      {HANJA_ONLY && (
        <label style={{
          display: 'flex', alignItems: 'center', gap: 8, width: '100%', maxWidth: 380, marginBottom: 8,
          fontSize: 13, fontWeight: 800, color: '#6b5b7a',
        }}>
          ✏️ 내 이름
          <input value={settings.childName} maxLength={10} placeholder="이름을 적어 주세요"
            onChange={e => changeSettings({ childName: e.target.value })} style={{
              flex: 1, padding: '7px 10px', borderRadius: 10, border: '2px solid #e6e1f5', fontSize: 14,
              fontFamily: 'inherit', fontWeight: 800, color: '#44405e', background: 'white',
            }} />
        </label>
      )}

      {/* 한국어 읽기가 안 되면 고치는 법 */}
      <VoiceHelp />

      {/* 오늘 공부 / 한자 카드 / 모의고사 / 시험지 */}
      <div style={{ display: 'flex', gap: 5, width: '100%', maxWidth: 380, marginBottom: 12 }}>
        {([['today', '📖 오늘 공부'], ['cards', '🃏 카드'], ['mock', '📝 모의고사'], ['sheet', '📄 시험지']] as [View, string][]).map(([v, label]) => (
          <button key={v} onClick={() => { playClick(); setView(v); }} style={{
            flex: 1, padding: '9px 0', borderRadius: 12, border: 'none', fontSize: 12, whiteSpace: 'nowrap', fontWeight: 900, cursor: 'pointer',
            fontFamily: 'inherit', background: view === v ? 'white' : 'rgba(255,255,255,0.5)',
            color: view === v ? '#7c4dff' : '#8a7a9a', boxShadow: view === v ? '0 3px 10px rgba(0,0,0,0.08)' : 'none',
          }}>{label}</button>
        ))}
      </div>

      {view === 'today' && (
        <>
          {/* 단계 */}
          <button onClick={() => { playClick(); setShowUnits(s => !s); }} style={{
            width: '100%', maxWidth: 380, marginBottom: 10, padding: '9px 14px', borderRadius: 14, border: 'none',
            background: 'rgba(255,255,255,0.85)', display: 'flex', justifyContent: 'space-between', alignItems: 'center',
            fontFamily: 'inherit', cursor: 'pointer',
          }}>
            <span style={{ fontSize: 13, fontWeight: 900, color: '#5b4b8a' }}>
              {reviewMode ? '🌟 30자 모두 배웠어요 — 복습 중' : `${unit.emoji} ${progress.unit + 1}단계 · ${unit.title}`}
            </span>
            <span style={{ fontSize: 12, fontWeight: 800, color: '#8a7a9a' }}>
              {reviewMode ? '' : `묶음 ${progress.set + 1} / ${SETS_PER_HANJA_UNIT} · `}단계 고르기 ▾
            </span>
          </button>
          {showUnits && (
            <div style={{ ...card, marginBottom: 10, padding: '10px 10px' }}>
              {HANJA_UNITS.map((u, i) => (
                <button key={u.title} onClick={() => { playClick(); chooseUnit(i); setShowUnits(false); }} style={{
                  width: '100%', display: 'flex', justifyContent: 'space-between', padding: '8px 10px', marginBottom: 4,
                  borderRadius: 12, border: 'none', background: i === progress.unit ? '#ede7ff' : '#faf8ff',
                  cursor: 'pointer', fontFamily: 'inherit',
                }}>
                  <span style={{ fontSize: 13, fontWeight: 800, color: '#44405e' }}>{u.emoji} {i + 1}단계 {u.title}</span>
                  <span style={{ fontFamily: HANJA_FONT, fontSize: 16, color: '#5b4b8a' }}>{u.chars.join(' ')}</span>
                </button>
              ))}
            </div>
          )}

          {progress.phase === 'learn' && char && (
            <div style={card}>
              <div style={{ display: 'flex', justifyContent: 'center', gap: 6, marginBottom: 8 }}>
                {progress.chars.map((c, i) => (
                  <span key={c + i} style={{
                    width: 40, height: 40, borderRadius: 12, display: 'flex', alignItems: 'center', justifyContent: 'center',
                    fontFamily: HANJA_FONT, fontSize: 22,
                    background: i < progress.step ? '#d4f5e2' : i === progress.step ? '#7c4dff' : '#f2f0fa',
                    color: i === progress.step ? 'white' : i < progress.step ? '#1e7d4f' : '#bbb',
                  }}>{i < progress.step ? '✓' : c}</span>
                ))}
              </div>
              {part === 'story' ? (
                <>
                  <HanjaStory h={char} />
                  <button onClick={() => { playClick(); setPart('write'); }} style={{ ...bigBtn(), marginTop: 12 }}>
                    따라 쓰러 가기 ✍️
                  </button>
                </>
              ) : (
                <>
                  <div style={{ fontSize: 18, fontWeight: 900, color: '#5b4b8a', marginBottom: 8 }}>
                    <span style={{ fontFamily: HANJA_FONT, fontSize: 26 }}>{char.char}</span> {hunEum(char)} — 따라 쓰기
                  </div>
                  <HanjaTrace char={char.char} />
                  <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
                    <button onClick={() => { playClick(); setPart('story'); }} style={{ ...lineBtn(), flex: '0 0 90px' }}>← 그림</button>
                    <button onClick={next} style={{ ...bigBtn(), flex: 1, width: 'auto' }}>
                      {progress.step + 1 >= progress.chars.length ? '문제 풀러 가기 →' : '다음 글자 →'}
                    </button>
                  </div>
                </>
              )}
            </div>
          )}

          {progress.phase === 'quiz' && qs[progress.queue[0]] && (
            <div style={card}>
              <QuestionCard key={`${progress.round}-${progress.results.length}`} q={qs[progress.queue[0]]}
                tag={firstTry ? `문제 ${progress.results.length + 1} / ${qs.length}` : `틀린 문제 다시! (${qs.length - progress.queue.length} / ${qs.length} 맞힘)`}
                onAnswer={ok => onAnswer(ok, qs[progress.queue[0]].char)} />
            </div>
          )}

          {progress.phase === 'done' && (
            <div style={card}>
              <div style={{ fontSize: 54 }}>🎉</div>
              <div style={{ fontSize: 20, fontWeight: 900, color: '#27ae60' }}>
                {perfect ? '3개 한 번에 다 맞았어!' : '틀렸던 문제도 다시 맞혔어! 💪'}
              </div>
              <div style={{ display: 'flex', gap: 8, justifyContent: 'center', margin: '10px 0' }}>
                {progress.chars.map(c => {
                  const h = hanjaOf(c);
                  return (
                    <div key={c} style={{ background: '#faf8ff', borderRadius: 14, padding: '6px 10px' }}>
                      <div style={{ fontFamily: HANJA_FONT, fontSize: 34, color: '#3b2f4a' }}>{c}</div>
                      <div style={{ fontSize: 12, fontWeight: 800, color: '#8a7a9a' }}>{h && hunEum(h)}</div>
                    </div>
                  );
                })}
              </div>
              {canDraw && (
                <>
                  <div style={{ fontSize: 13, color: '#888', marginBottom: 8 }}>
                    {perfect ? `한 번에 다 맞혀서 쿠폰 ${couponCount}장!` : `쿠폰 1장! 다음엔 한 번에 다 맞히면 ${COUPONS_FOR_PERFECT}장!`} (한자 쿠폰 오늘 {hanjaCouponsLeft}번 남음)
                  </div>
                  <button onClick={() => { playClick(); draw(); }} style={{
                    ...bigBtn(), background: 'linear-gradient(135deg,#f6d365,#fda085)', color: '#5b4a2a', fontSize: 18,
                  }}>🎁 쿠폰 {couponCount > 1 ? `${couponCount}장 ` : ''}뽑기!</button>
                </>
              )}
              {drawn.length > 0 && (
                <div style={{ display: 'flex', gap: 8, marginBottom: 6 }}>
                  {drawn.map((c, i) => (
                    <div key={i} style={{ flex: 1, background: c.color, borderRadius: 18, padding: '12px 6px', border: '3px dashed rgba(255,255,255,0.9)' }}>
                      <div style={{ fontSize: 38 }}>{c.emoji}</div>
                      <div style={{ fontSize: 15, fontWeight: 900, color: '#3b2f4a' }}>{c.name}</div>
                    </div>
                  ))}
                </div>
              )}
              {drawn.length > 0 && <div style={{ fontSize: 13, fontWeight: 700, color: '#5b4a6a' }}>🎟️ 쿠폰 지갑에 담았어요!</div>}
              {HANJA_ONLY && (
                <div style={{
                  display: 'inline-block', margin: '4px 0 6px', padding: '10px 18px', borderRadius: '50%',
                  border: '4px double #d6403a', color: '#d6403a', fontSize: 17, fontWeight: 900, transform: 'rotate(-8deg)',
                }}>{perfect ? '💯 참 잘했어요' : '🌟 잘했어요'}</div>
              )}
              {!HANJA_ONLY && !canDraw && !drawn.length && progress.rewardedRound !== progress.round && (
                <div style={{ fontSize: 13, color: '#888', fontWeight: 700 }}>오늘 한자 쿠폰은 다 받았어요. 그래도 별은 계속 받아요! ⭐</div>
              )}
              <button onClick={() => { playClick(); nextRound(); }} style={{ ...bigBtn(), marginTop: 12 }}>
                다음 한자 배우기 →
              </button>
            </div>
          )}
        </>
      )}

      {view === 'cards' && (
        <div style={{ width: '100%', maxWidth: 380 }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: '#6b6b7d', marginBottom: 10 }}>
            30자 모두 눌러서 그림 이야기와 따라 쓰기를 볼 수 있어요. 배운 글자는 색이 진해져요.
          </div>
          {HANJA_UNITS.map((u, ui) => (
            <div key={u.title} style={{ marginBottom: 12 }}>
              <div style={{ fontSize: 13, fontWeight: 900, color: '#5b4b8a', marginBottom: 6 }}>{u.emoji} {ui + 1}단계 · {u.title}</div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 6 }}>
                {u.chars.map(c => {
                  const h = hanjaOf(c) as Hanja;
                  const e = progress.srs[c];
                  return (
                    <button key={c} onClick={() => { playClick(); setOpenCard(h); }} style={{
                      padding: '6px 0', borderRadius: 14, border: 'none', cursor: 'pointer', fontFamily: 'inherit',
                      background: e ? 'white' : 'rgba(255,255,255,0.5)', boxShadow: e ? '0 3px 10px rgba(0,0,0,0.08)' : 'none',
                    }}>
                      <div style={{ fontFamily: HANJA_FONT, fontSize: 30, color: e ? '#3b2f4a' : '#c4bcd6' }}>{c}</div>
                      <div style={{ fontSize: 10, fontWeight: 800, color: e ? '#8a7a9a' : '#c4bcd6' }}>{hunEum(h)}</div>
                      <div style={{ fontSize: 9, height: 11 }}>{e ? '⭐'.repeat(Math.min(3, Math.max(0, e.box - 1))) : ''}</div>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {view === 'mock' && !mockOpen && (
        <div style={card}>
          <div style={{ fontSize: 46 }}>📝</div>
          <div style={{ fontSize: 19, fontWeight: 900, color: '#44405e', marginBottom: 6 }}>8급 모의고사</div>
          <div style={{ fontSize: 14, color: '#6b6b7d', fontWeight: 700, lineHeight: 1.6, marginBottom: 12 }}>
            훈음 고르기 · 한자 찾기 · 낱말 읽기 · 짝꿍 글자<br />
            {MOCK_COUNT}문제 · {Math.ceil(MOCK_COUNT * MOCK_PASS)}개 맞히면 합격 (연습용)<br />
            {seenCount >= 10 ? `배운 글자 ${seenCount}자에서 나와요` : '아직 배운 글자가 적어서 30자 전체에서 나와요'}
          </div>
          {progress.mockBest > 0 && (
            <div style={{ fontSize: 13, fontWeight: 800, color: '#7c4dff', marginBottom: 10 }}>
              최고 점수 {progress.mockBest} / {MOCK_COUNT}{progress.mockPassed && ` · 🎓 ${progress.mockPassed} 합격`}
            </div>
          )}
          <button onClick={() => { playClick(); setMockOpen(true); }} style={bigBtn()}>시작하기 ✏️</button>
          <div style={{ fontSize: 11, color: '#aaa', marginTop: 10, lineHeight: 1.5 }}>
            실제 시험의 문항 수·시간·합격선은 대한검정회 시험 안내를 확인해 주세요.
          </div>
        </div>
      )}
      {view === 'mock' && mockOpen && (
        <MockExam known={new Set(Object.keys(progress.srs))} name={settings.childName}
          onFinish={(score, passed) => { recordMock(score, passed); addPoints(passed ? 10 : 3); markActive(); }}
          onClose={() => setMockOpen(false)} />
      )}

      {view === 'sheet' && !sheetOpen && (
        <div style={card}>
          <div style={{ fontSize: 46 }}>📄</div>
          <div style={{ fontSize: 19, fontWeight: 900, color: '#44405e', marginBottom: 6 }}>8급 한자시험 연습지</div>
          <div style={{ fontSize: 14, color: '#6b6b7d', fontWeight: 700, lineHeight: 1.6, marginBottom: 12 }}>
            공책에 푸는 것처럼 한 장을 다 풀고 채점해요<br />
            문장 속 한자어 {SHEET_PART1}문제 + 한자 보고 고르기 {SHEET_PART2}문제<br />
            {seenCount >= 10 ? `배운 글자 ${seenCount}자에서 나와요` : '아직 배운 글자가 적어서 30자 전체에서 나와요'}
          </div>
          <button onClick={() => { playClick(); setSheetOpen(true); }} style={bigBtn()}>시험지 받기 ✏️</button>
        </div>
      )}
      {view === 'sheet' && sheetOpen && (
        <Worksheet known={new Set(Object.keys(progress.srs))} name={settings.childName}
          onFinish={(score, total) => { addPoints(score === total ? 8 : 3); markActive(); }}
          onClose={() => setSheetOpen(false)} />
      )}

      {openCard && <CardModal h={openCard} onClose={() => setOpenCard(null)} />}

      <div style={{ fontSize: 10, color: '#b3a9c6', marginTop: 20, textAlign: 'center', lineHeight: 1.5 }}>
        선정한자·훈음: 대한검정회 8급 표제훈음 · 획순 자료: Make Me a Hanzi (Arphic Public License)
      </div>
    </div>
  );
}
