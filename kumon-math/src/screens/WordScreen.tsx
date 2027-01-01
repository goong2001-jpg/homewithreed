import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { wordsForDay, questionsForDay, WORDS_PER_DAY, TEST_COUNT } from '../words/dailySet';
import { WORD_BANK, Word } from '../words/wordBank';
import { drawCoupon, CouponKind, COUPONS } from '../words/coupons';
import { useWordProgress, COUPONS_FOR_PERFECT } from '../hooks/useWordProgress';
import { useGameState } from '../hooks/useGameState';
import { useMissions } from '../hooks/useMissions';
import { useStreak } from '../hooks/useStreak';
import { MissionCard, MissionCelebration, OffAppSheet } from '../components/DailyMission';
import { MISSION_BONUS } from '../words/missions';
import { fairyLine } from '../words/fairy';
import { todayKey } from '../words/dailySet';
import { speakWord, speakPhonics, warmUpVoices, speechSupported } from '../alphabet/speech';
import { firstSoundKo, firstSoundPhrase } from '../words/phonics';
import Avatar from '../components/Avatar';
import Shop from '../components/Shop';
import CouponWallet from '../components/CouponWallet';
import { playCorrect, playWrong, playStreak, playClick } from '../utils/sounds';
import { SoundIntro, UnitPicker, ColoredWord } from '../components/SoundIntro';
import { UNITS } from '../words/units';
import FairyBubble from '../components/FairyBubble';
import ParentGate from '../components/ParentGate';
import WeeklyCard from '../components/WeeklyCard';
import GradTest, { GRAD_STARS } from '../components/GradTest';
import { useSettings } from '../hooks/useSettings';
import { logConfusion, logDay, readLog, sumDays, weekOf, DAILY_MINUTES } from '../words/log';
import { useTodayLog } from '../hooks/useTodayLog';
import { addDays, isoToday, weekIndex } from '../words/dates';

// 엄마·아빠 메뉴는 열 때만 내려받는다
const ParentScreen = lazy(() => import('../components/ParentScreen'));

const WEEKLY_KEY = 'word_weekly';

/** 새 주에 처음 열었고 지난주에 공부한 날이 있으면 지난주의 날짜를 돌려준다 (칭찬 카드용) */
function weeklyCardDate(): string | null {
  const today = isoToday();
  try {
    const shown = localStorage.getItem(WEEKLY_KEY);
    const thisWeek = String(weekIndex(today));
    if (shown === thisWeek) return null;
    localStorage.setItem(WEEKLY_KEY, thisWeek);
    const lastWeek = addDays(today, -7);
    return sumDays(weekOf(readLog(), lastWeek).map(d => d.log)).studyDays > 0 ? lastWeek : null;
  } catch { return null; }
}

/** AI 영어 친구 — Claude 페이지 '구름이의 영어 친구' */
const AI_FRIEND_URL = 'https://claude.ai/artifact/8AjWkoCCNVRojY8kbk7Md7';

export default function WordScreen() {
  const {
    progress, learnNext, answer, earnCoupon, useCoupon, tradeCoupon,
    practiceAgain, totalCoupons, rewardedThisRound, couponsLeftToday,
    completeSet, chooseUnit, saveToPiggy, buyBigReward, passGrad,
  } = useWordProgress();
  const { settings, change: changeSettings } = useSettings();
  // 엄마·아빠 메뉴: 'gate' = 확인 중, 'open' = 열림
  const [parent, setParent] = useState<'gate' | 'open' | null>(null);
  const [weeklyDate, setWeeklyDate] = useState<string | null>(weeklyCardDate);
  const [gradUnit, setGradUnit] = useState<number | null>(null);
  const { gameState, items, buyItem, equipItem, addPoints, recordCorrect } = useGameState();
  const { missions, bump, reward, closeCelebration, allDone, needsReward, minutes } = useMissions();
  const todayLog = useTodayLog();
  // 앱 밖 영어 시간: 'gate' = 엄마·아빠 확인 중, 'open' = 기록 창
  const [offApp, setOffApp] = useState<'gate' | 'open' | null>(null);
  const { streak, markActive } = useStreak();

  // 오답 노트에서 오늘 다시 볼 단어 (날이 바뀔 때 정해져 오늘 하루는 그대로다)
  const missedKey = progress.todayMissed.join('|');
  const missedWords = useMemo(
    () => WORD_BANK.filter(w => missedKey.split('|').includes(w.en)),
    [missedKey],
  );
  // 간격 반복에서 오늘 복습 차례인 단어 (묶음을 시작할 때 정해져 묶음 동안은 그대로다)
  const reviewKey = progress.todayReview.join('|');
  const reviewWords = useMemo(
    () => reviewKey.split('|').map(en => WORD_BANK.find(w => w.en === en)).filter((w): w is Word => !!w),
    [reviewKey],
  );
  // 오늘 배우는 소리 단계 (날이 바뀔 때 정해진다)
  const plan = progress.todayPlan;
  const words = useMemo(
    // 오답 노트 단어는 그날 첫 묶음에만 넣는다
    () => wordsForDay({ unit: plan.unit, unitDay: plan.unitDay }, undefined, progress.round === 0 ? missedWords : [], reviewWords),
    [progress.round, plan.unit, plan.unitDay, missedWords, reviewWords],
  );
  // 오늘 단어 중 복습(이미 상자에 있는 단어)과 새 단어 수
  const reviewCount = words.filter(w => progress.srs[w.en]).length;
  const newCount = words.length - reviewCount;
  const [introOpen, setIntroOpen] = useState(
    progress.phase === 'learn' && progress.learned === 0 && progress.round === 0,
  );
  const [showUnits, setShowUnits] = useState(false);
  const todaySounds = UNITS[plan.unit % UNITS.length];
  // 단어는 묶음(round)이 정하고, 문제는 도전할 때마다(attempt) 달라진다.
  // 지난번에 틀렸던 단어는 문제로 먼저 나온다.
  const questions = useMemo(
    () => questionsForDay(words, progress.round * 100 + progress.attempt, undefined, missedKey.split('|')),
    [words, progress.round, progress.attempt, missedKey],
  );

  const [picked, setPicked] = useState<string | null>(null);
  const [showWallet, setShowWallet] = useState(false);
  const [showShop, setShowShop] = useState(false);
  // 뽑은 쿠폰 (한 번에 다 맞히면 두 장)
  const [drawn, setDrawn] = useState<CouponKind[]>([]);
  const roundRef = useRef(progress.round);
  const [drawing, setDrawing] = useState(false);
  const [happy, setHappy] = useState(false);
  // 보기를 눌러 첫소리를 들어보고, 확인 버튼으로 고른다
  const [selected, setSelected] = useState<string | null>(null);
  const rewardRef = useRef<HTMLDivElement>(null);

  // 오늘 처음 열었는지 — 요정이 첫 단어에서 인사한다
  const [firstVisit] = useState(() => {
    try {
      if (localStorage.getItem('word_greeted') === todayKey()) return false;
      localStorage.setItem('word_greeted', todayKey());
    } catch {}
    return true;
  });

  // 스트릭이 오르면 잠깐 튀어오르는 효과
  const streakDays = streak.current;
  const prevStreak = useRef(streakDays);
  const [streakPop, setStreakPop] = useState(false);
  useEffect(() => {
    const grew = streakDays > prevStreak.current;
    prevStreak.current = streakDays;
    if (!grew) return;
    setStreakPop(true);
    const t = setTimeout(() => setStreakPop(false), 900);
    return () => clearTimeout(t);
  }, [streakDays]);

  // 영어 30분을 채우면 별 보너스 (하루 한 번) — 축하 화면은 닫을 때까지 보여준다
  useEffect(() => {
    if (needsReward) { reward(); addPoints(MISSION_BONUS); playStreak(); }
  }, [needsReward, reward, addPoints]);
  const celebrating = allDone && !missions.celebrated;

  useEffect(() => { warmUpVoices(); }, []);

  // 새 회차를 시작하면 지난 회차에서 뽑은 쿠폰 카드를 치운다
  useEffect(() => {
    if (roundRef.current !== progress.round) {
      roundRef.current = progress.round;
      setDrawn([]);
      // 새 소리 단계로 넘어갔으면 소리 카드부터 보여준다
      if (plan.unitDay === 0) setIntroOpen(true);
    }
  }, [progress.round, plan.unitDay]);

  // 틀린 문제는 뒤로 다시 들어가므로, 지금 낼 문제는 queue 맨 앞이다
  const qIndex = progress.results.length;           // 지금까지 답한 횟수 (바뀔 때마다 새 문제)
  const solved = TEST_COUNT - progress.queue.length; // 맞힌 문제 수
  const wrongCount = progress.results.filter(r => !r).length;
  const question = questions[progress.queue[0] ?? 0];
  const isRetryQ = progress.results.length >= TEST_COUNT; // 틀렸던 문제를 다시 묻는 중
  const word = words[Math.min(progress.learned, words.length - 1)];

  // 단어가 바뀌면 자동으로 읽어준다
  useEffect(() => {
    if (progress.phase === 'learn' && word && !introOpen) {
      const t = setTimeout(() => speakWord(word.en), 300);
      return () => clearTimeout(t);
    }
  }, [progress.phase, progress.learned, word, introOpen]);

  // 문제가 바뀌면 그 단어를 읽어준다 (듣고 고르기)
  useEffect(() => {
    if (progress.phase === 'test' && question && picked === null) {
      const t = setTimeout(() => speakWord(question.word.en), 400);
      return () => clearTimeout(t);
    }
  }, [progress.phase, qIndex, question, picked]);

  const handleNextWord = useCallback(() => {
    playClick();
    addPoints(1);              // 단어 하나 볼 때마다 별 1개
    learnNext(WORDS_PER_DAY, word?.en);
    bump('cards');             // 오늘 미션: 단어 카드 보기
    markActive();              // 오늘 공부함 — 스트릭
  }, [learnNext, addPoints, word, bump, markActive]);

  const handleChoice = useCallback((en: string) => {
    if (picked !== null || !question) return;
    setPicked(en);
    const correct = en === question.word.en;
    markActive();              // 답을 하나라도 하면 오늘 공부한 날
    // 별 2개 + 정답 개수 1 (상점 아이템 해금에 쓰인다) + 오늘 미션: 퀴즈 맞히기
    if (correct) { playCorrect(); setHappy(true); recordCorrect(2); bump('quiz'); }
    else {
      playWrong();
      logConfusion(question.word.en, en);   // 헷갈린 짝으로 적어 둔다
      // 정답을 소리로도 들려줘서 머리에 남게 한다
      setTimeout(() => speakWord(question.word.en), 500);
    }
    // 처음 세 번은 각 문제를 처음 푸는 것, 그 뒤는 틀린 문제를 다시 푸는 것
    const firstTry = progress.results.length < TEST_COUNT;
    setTimeout(() => {
      setHappy(false);
      setPicked(null);
      setSelected(null);
      answer(correct, question.word.en, firstTry);
    }, correct ? 900 : 2600);
  }, [picked, question, answer, recordCorrect, progress.results.length, bump, markActive]);

  // 요정의 기억 — 기록을 보고 한마디 (없으면 평소 말풍선)
  const fairyNote = useMemo(() => fairyLine({
    today: todayKey(),
    word: word?.en,
    todayWords: words.map(w => w.en),
    srs: progress.srs,
    yesterdayMissed: progress.yesterdayMissed,
    todayMissed: progress.todayMissed,
    todayCorrect: progress.todayCorrect,
    streak,
    firstVisit: firstVisit && progress.learned === 0 && progress.round === 0,
    yesterdayLearned: progress.yesterdayLearned,
    missionsDone: allDone,
  }), [
    word, words, progress.srs, progress.yesterdayMissed, progress.todayMissed, progress.todayCorrect,
    progress.learned, progress.round, progress.yesterdayLearned, streak, firstVisit, allDone,
  ]);

  // 틀린 문제도 결국 다 맞혀야 끝난다 — 끝났다면 모두 맞힌 것
  const testFinished = progress.queue.length === 0;
  useEffect(() => {
    if (progress.phase === 'test' && testFinished) completeSet();
  }, [progress.phase, testFinished, completeSet]);
  const allCorrect = testFinished;

  // 3문제를 한 번에 다 맞히면 두 장, 틀렸다가 다시 맞히면 한 장
  const couponCount = couponsLeftToday > 0 ? (wrongCount === 0 ? COUPONS_FOR_PERFECT : 1) : 0;

  // 다 맞히면 쿠폰 뽑기
  const handleDraw = useCallback(() => {
    if (drawing || couponCount <= 0) return;
    setDrawing(true);
    playClick();
    let spins = 0;
    const spin = () => {
      spins++;
      // 두 장이면 서로 다른 그림이 돌아가게 한 칸씩 어긋나게 보여준다
      setDrawn(Array.from({ length: couponCount }, (_, i) => COUPONS[(spins + i * 2) % COUPONS.length]));
      if (spins < 14) setTimeout(spin, 90 + spins * 12);
      else {
        const prizes = Array.from({ length: couponCount }, () => drawCoupon());
        setDrawn(prizes);
        earnCoupon(prizes.map(p => p.id));
        playStreak();
        setDrawing(false);
        setTimeout(() => rewardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 150);
      }
    };
    spin();
  }, [drawing, earnCoupon, couponCount]);

  const card: React.CSSProperties = {
    background: 'white', borderRadius: 24, padding: '22px 20px',
    width: '100%', maxWidth: 360, textAlign: 'center',
    boxShadow: '0 8px 30px rgba(0,0,0,0.12)',
  };

  return (
    <div style={{
      minHeight: '100vh',
      background: 'linear-gradient(160deg,#fde2e4 0%,#cddafd 45%,#d7f9f1 100%)',
      display: 'flex', flexDirection: 'column', alignItems: 'center',
      padding: '14px 16px 40px',
      fontFamily: "'Nunito','Noto Sans KR',sans-serif",
    }}>
      {/* 상단 */}
      <div style={{
        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
        width: '100%', maxWidth: 380, marginBottom: 12,
      }}>
        <div>
          <div style={{ fontSize: 21, fontWeight: 900, color: '#44405e' }}>📖 영어 단어</div>
          <div style={{ fontSize: 11, fontWeight: 800, color: '#8a7a9a', marginTop: 2 }}>
            복습 {reviewCount} · 새 단어 {newCount}
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          {/* 🔥 연속 학습 — 오르면 잠깐 튀어오른다 */}
          <div
            className={streakPop ? 'streak-pop' : ''}
            title={`최고 ${streak.best}일`}
            style={{
              background: streak.current > 0 ? 'linear-gradient(135deg,#ffe29f,#ff9a6c)' : 'white',
              borderRadius: 14, padding: '7px 9px', fontSize: 12, fontWeight: 900,
              color: streak.current > 0 ? '#7a2e0e' : '#aaa', boxShadow: '0 3px 10px rgba(0,0,0,0.1)',
              display: 'flex', flexDirection: 'column', alignItems: 'center', lineHeight: 1.15,
            }}
          >
            <span>🔥 {streak.current}일 연속</span>
            {streak.freezes > 0 && <span style={{ fontSize: 10, color: '#2a6f97' }}>🧊 프리즈 {streak.freezes}개</span>}
          </div>
          <div style={{
            background: 'white', borderRadius: 14, padding: '7px 10px',
            fontSize: 14, fontWeight: 800, color: '#f39c12',
            boxShadow: '0 3px 10px rgba(0,0,0,0.1)',
          }}>⭐ {gameState.points}</div>
          <button
            onClick={() => { setShowWallet(true); playClick(); }}
            style={{
              background: 'linear-gradient(135deg,#f6d365,#fda085)', color: '#5b4a2a',
              border: 'none', borderRadius: 14, padding: '8px 10px',
              fontSize: 14, fontWeight: 800, cursor: 'pointer', fontFamily: 'inherit',
              boxShadow: '0 4px 12px rgba(246,211,101,0.6)',
            }}
          >🎟️ {totalCoupons}</button>
          <button
            onClick={() => { setShowShop(true); playClick(); }}
            style={{
              background: 'linear-gradient(135deg,#f093fb,#f5576c)', color: 'white',
              border: 'none', borderRadius: 14, padding: '8px 9px',
              fontSize: 14, fontWeight: 800, cursor: 'pointer', fontFamily: 'inherit',
            }}
          >🛍️</button>
        </div>
      </div>

      {/* 오늘의 영어 30분 — 채우면 "오늘 끝" */}
      <MissionCard missions={missions} minutes={minutes} goal={DAILY_MINUTES}
        offMin={todayLog.offMin} onAddOffline={() => setOffApp('gate')} />
      {offApp === 'gate' && (
        <ParentGate title="앱 밖 영어 시간 더하기" onPass={() => setOffApp('open')} onCancel={() => setOffApp(null)} />
      )}
      {offApp === 'open' && (
        <OffAppSheet offMin={todayLog.offMin}
          onAdd={m => { logDay('offMin', m); if (m > 0) markActive(); }}
          onClose={() => setOffApp(null)} />
      )}

      {/* AI 영어 친구 — Claude 페이지 '구름이의 영어 친구'를 새 탭으로 연다 */}
      <div style={{ width: '100%', maxWidth: 380, marginBottom: 12, textAlign: 'center' }}>
        <a
          href={AI_FRIEND_URL}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => playClick()}
          style={{
            display: 'block', padding: '12px 14px', borderRadius: 16, textDecoration: 'none',
            background: 'linear-gradient(135deg,#a1c4fd,#c2e9fb)', color: '#1f3b6e',
            fontSize: 16, fontWeight: 900, boxShadow: '0 4px 14px rgba(161,196,253,0.6)',
          }}
        >🤖 AI 친구랑 말하기</a>
        <div style={{ fontSize: 11, fontWeight: 700, color: '#8a7a9a', marginTop: 4 }}>
          크롬에서 열려요 · 아빠 계정 로그인 필요
        </div>
      </div>

      {/* 소리 단계를 다 배웠으면 졸업 시험 — 문제를 푸는 동안에는 감춘다 */}
      {progress.pendingGrad.length > 0 && (progress.phase !== 'test' || testFinished) && (
        <button
          onClick={() => { setGradUnit(progress.pendingGrad[0]); playClick(); }}
          style={{
            width: '100%', maxWidth: 380, marginBottom: 12, padding: '12px 14px', borderRadius: 16, border: 'none',
            background: 'linear-gradient(135deg,#f6d365,#fda085)', color: '#5b3a1a',
            fontSize: 15, fontWeight: 900, cursor: 'pointer', fontFamily: 'inherit',
            boxShadow: '0 4px 14px rgba(246,211,101,0.6)',
          }}
        >🎓 {progress.pendingGrad[0] + 1}단계를 다 배웠어! 졸업 시험 보기 →</button>
      )}

      {/* 오늘 진행 */}
      <div style={{
        width: '100%', maxWidth: 380, background: 'white', borderRadius: 16,
        padding: '10px 16px', marginBottom: 12, boxShadow: '0 4px 14px rgba(0,0,0,0.08)',
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: '#888', marginBottom: 5 }}>
          <span>
            {progress.phase === 'learn' ? `오늘의 단어 ${progress.learned + 1} / ${WORDS_PER_DAY}`
              : progress.phase === 'test' && progress.queue.length === 0 ? `문제 다 풀었어! (${TEST_COUNT} / ${TEST_COUNT})`
              : progress.phase === 'test' ? (isRetryQ ? `틀린 단어 다시! (${solved} / ${TEST_COUNT} 맞힘)` : `문제 ${qIndex + 1} / ${TEST_COUNT}`)
              : '오늘 공부 끝! 🎉'}
          </span>
          <span style={{ color: '#9b59b6', fontWeight: 700 }}>📚 지금까지 {progress.totalLearned}개</span>
        </div>
        <div style={{ background: '#eee', borderRadius: 99, height: 9, overflow: 'hidden' }}>
          <div style={{
            width: `${progress.phase === 'done' ? 100
              : progress.phase === 'test'
                ? 60 + (solved / TEST_COUNT) * 40
                : (progress.learned / WORDS_PER_DAY) * 60}%`,
            height: '100%', borderRadius: 99,
            background: 'linear-gradient(90deg,#a18cd1,#fbc2eb)',
            transition: 'width 0.4s ease',
          }} />
        </div>
      </div>

      {/* 오늘의 소리 — 누르면 단계를 고를 수 있다 */}
      <button
        onClick={() => { setShowUnits(true); playClick(); }}
        style={{
          width: '100%', maxWidth: 380, marginBottom: 10, padding: '9px 14px',
          borderRadius: 14, border: 'none', background: 'rgba(255,255,255,0.85)',
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          cursor: 'pointer', fontFamily: 'inherit', boxShadow: '0 3px 10px rgba(0,0,0,0.06)',
        }}
      >
        <span style={{ fontSize: 13, fontWeight: 800, color: '#9b59b6' }}>
          🔤 오늘의 소리 ({plan.unit % UNITS.length + 1}단계)
        </span>
        <span style={{ fontSize: 17, fontWeight: 900, color: '#44405e' }}>
          {todaySounds[0].label} <span style={{ color: '#e67e22' }}>{todaySounds[0].ko}</span>
          {'  ·  '}
          {todaySounds[1].label} <span style={{ color: '#e67e22' }}>{todaySounds[1].ko}</span>
        </span>
      </button>

      {/* 아바타 */}
      <div className={happy ? 'avatar-bounce' : ''} style={{ marginBottom: 10 }}>
        <Avatar items={items} mood={happy ? 'happy' : 'idle'} size="small" />
      </div>

      {/* ── 단어 배우기 ── */}
      {progress.phase === 'learn' && introOpen && (
        <SoundIntro unit={plan.unit} unitDay={plan.unitDay} onStart={() => setIntroOpen(false)} />
      )}

      {progress.phase === 'learn' && word && !introOpen && (
        <div style={card}>
          <div style={{ fontSize: 96, lineHeight: 1.1, marginBottom: 6 }}>{word.emoji}</div>
          <div style={{ fontSize: 38, fontWeight: 900, color: '#5b4b8a', letterSpacing: 1 }}>
            <ColoredWord en={word.en} />
          </div>
          <div style={{ fontSize: 19, fontWeight: 700, color: '#888', marginTop: 4, marginBottom: 10 }}>
            {word.ko}
          </div>
          {/* 요정이 이 단어로 문장을 말한다 — 누르면 들려준다 */}
          <FairyBubble word={word} note={fairyNote} style={{ marginBottom: 14 }} />
          <div style={{ display: 'flex', gap: 10 }}>
            <button
              onClick={() => { speakWord(word.en); playClick(); }}
              style={{
                flex: 1, padding: '13px 0', borderRadius: 14,
                border: '2px solid #7c4dff', background: 'white', color: '#7c4dff',
                fontSize: 15, fontWeight: 800, cursor: 'pointer', fontFamily: 'inherit',
              }}
            >🔊 다시 듣기</button>
            <button
              onClick={handleNextWord}
              style={{
                flex: 1.2, padding: '13px 0', borderRadius: 14, border: 'none',
                background: 'linear-gradient(135deg,#667eea,#764ba2)', color: 'white',
                fontSize: 15, fontWeight: 800, cursor: 'pointer', fontFamily: 'inherit',
                boxShadow: '0 4px 14px rgba(102,126,234,0.45)',
              }}
            >
              {progress.learned + 1 >= WORDS_PER_DAY ? '문제 풀러 가기 →' : '다음 단어 →'}
            </button>
          </div>
        </div>
      )}

      {/* ── 테스트 ── */}
      {progress.phase === 'test' && !testFinished && question && (
        <div style={card}>
          {progress.todayMissed.includes(question.word.en) && progress.round === 0 && (
            <div style={{ fontSize: 12, fontWeight: 800, color: '#c0392b', marginBottom: 4 }}>
              📒 지난번에 틀렸던 단어!
            </div>
          )}
          {question.kind === 'picture' ? (
            <>
              {/* 거꾸로 문제: 영어를 듣고 알맞은 그림을 고른다 */}
              <div style={{ fontSize: 15, fontWeight: 800, color: '#e67e22', marginBottom: 8 }}>
                잘 듣고 알맞은 그림을 골라봐! 👂
              </div>
              <div style={{ fontSize: 42, fontWeight: 900, color: '#5b4b8a', margin: '10px 0 8px' }}>
                {question.word.en}
              </div>
            </>
          ) : (
            <>
              <div style={{ fontSize: 15, fontWeight: 800, color: '#e67e22', marginBottom: 8 }}>
                이건 영어로 뭘까? 🤔
              </div>
              <div style={{ fontSize: 86, lineHeight: 1.1 }}>{question.word.emoji}</div>
              <div style={{ fontSize: 17, fontWeight: 700, color: '#888', marginBottom: 6 }}>
                {question.word.ko}
              </div>
            </>
          )}
          <div style={{ display: 'flex', gap: 8, justifyContent: 'center', marginBottom: 12 }}>
            <button
              onClick={() => { speakWord(question.word.en); playClick(); }}
              style={{
                border: '2px solid #7c4dff', background: 'white', borderRadius: 12,
                padding: '8px 14px', fontSize: 13, fontWeight: 800,
                color: '#7c4dff', cursor: 'pointer', fontFamily: 'inherit',
              }}
            >🔊 다시 듣기</button>
          </div>

          <div style={{ fontSize: 13, fontWeight: 700, color: '#a35f12', marginBottom: 8 }}>
            {question.kind === 'picture'
              ? '👆 그림을 골라서 확인을 눌러!'
              : '👆 보기를 누르면 첫소리가 들려요. 고른 뒤 확인!'}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            {question.choices.map(c => {
              const isPicked = picked === c.en;
              const isAnswer = c.en === question.word.en;
              const show = picked !== null;
              const isSel = selected === c.en;
              return (
                <button
                  key={c.en}
                  onClick={() => {
                    if (show) return;
                    setSelected(c.en);
                    if (question.kind === 'word') speakPhonics(firstSoundPhrase(c.en));
                    else playClick();
                  }}
                  disabled={show}
                  style={{
                    padding: '12px 6px', borderRadius: 16,
                    border: isSel && !show ? '3px solid #7c4dff' : '3px solid transparent',
                    background: show
                      ? (isAnswer ? 'linear-gradient(135deg,#84fab0,#8fd3f4)'
                        : isPicked ? '#ffd6d6' : '#f2f0fa')
                      : isSel ? '#ede7ff' : '#f2f0fa',
                    color: show && isAnswer ? '#1e5c40' : '#4a4463',
                    fontSize: 17, fontWeight: 800, cursor: show ? 'default' : 'pointer',
                    fontFamily: 'inherit', transition: 'all 0.2s',
                    boxShadow: show && isAnswer ? '0 4px 14px rgba(39,174,96,0.3)' : 'none',
                  }}
                >
                  {question.kind === 'picture'
                    ? <span style={{ fontSize: 46, lineHeight: 1.1 }}>{c.emoji}</span>
                    : c.en}
                  {isSel && !show && question.kind === 'word' && (
                    <div style={{ fontSize: 12, color: '#e67e22', marginTop: 2 }}>
                      🔉 {firstSoundKo(c.en)}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
          <button
            onClick={() => selected && handleChoice(selected)}
            disabled={!selected || picked !== null}
            style={{
              width: '100%', marginTop: 12, padding: '14px 0', borderRadius: 16, border: 'none',
              background: selected && picked === null
                ? 'linear-gradient(135deg,#667eea,#764ba2)' : '#ddd',
              color: 'white', fontSize: 17, fontWeight: 900,
              cursor: selected && picked === null ? 'pointer' : 'not-allowed', fontFamily: 'inherit',
            }}
          >이걸로 할래! ✅</button>
          {picked !== null && picked !== question.word.en && (
            <div style={{ marginTop: 12, fontSize: 15, fontWeight: 800, color: '#e74c3c' }}>
              아쉬워! 정답은 <b>{question.word.emoji} {question.word.en}</b> 이야
              <div style={{ fontSize: 13, color: '#a35f12', marginTop: 4 }}>
                이 단어는 조금 뒤에 다시 나와요. 기억해 둬! 🧠
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── 테스트 결과 ── */}
      {progress.phase === 'test' && testFinished && (
        <div style={card}>
          <div style={{ fontSize: 56, marginBottom: 6 }}>{allCorrect ? '🎉' : '💪'}</div>
          <div style={{ fontSize: 20, fontWeight: 900, color: allCorrect ? '#27ae60' : '#e67e22', marginBottom: 6 }}>
            {wrongCount === 0 ? '3개 한 번에 다 맞았어!' : '틀렸던 단어도 다시 맞혔어! 💪'}
          </div>
          <div style={{ fontSize: 14, color: '#888', marginBottom: 16, lineHeight: 1.5 }}>
            {allCorrect
              ? (rewardedThisRound
                  ? (couponsLeftToday > 0
                      ? `한 번 더 하면 쿠폰을 또 받을 수 있어요! (오늘 ${couponsLeftToday}번 남음)`
                      : '오늘 받을 수 있는 쿠폰을 다 받았어요 😊')
                  : couponsLeftToday > 0
                    ? (wrongCount === 0
                        ? `한 번에 다 맞혀서 쿠폰 ${couponCount}장! (오늘 ${couponsLeftToday}번 남음)`
                        : `쿠폰 1장을 뽑을 수 있어요! 다음엔 한 번에 다 맞히면 ${COUPONS_FOR_PERFECT}장! (오늘 ${couponsLeftToday}번 남음)`)
                    : '오늘 받을 수 있는 쿠폰을 다 받았어요 😊')
              : '다시 도전하면 쿠폰을 받을 수 있어요!'}
          </div>

          {allCorrect && !rewardedThisRound && couponsLeftToday > 0 && drawn.length === 0 && (
            <button
              onClick={handleDraw}
              style={{
                width: '100%', padding: '16px 0', borderRadius: 16, border: 'none',
                background: 'linear-gradient(135deg,#f6d365,#fda085)', color: '#5b4a2a',
                fontSize: 18, fontWeight: 900, cursor: 'pointer', fontFamily: 'inherit',
                boxShadow: '0 6px 20px rgba(246,211,101,0.7)',
              }}
            >🎁 쿠폰 {couponCount > 1 ? `${couponCount}장 ` : ''}뽑기!</button>
          )}

          {drawn.length > 0 && (
            <div ref={rewardRef} style={{ animation: drawing ? 'none' : 'fadeIn 0.4s ease' }}>
              <div style={{ display: 'flex', gap: 10 }}>
                {drawn.map((c, i) => (
                  <div key={i} style={{
                    flex: 1, background: c.color, borderRadius: 20,
                    padding: drawn.length > 1 ? '16px 6px' : '20px 16px',
                    border: '3px dashed rgba(255,255,255,0.9)',
                  }}>
                    <div style={{ fontSize: drawn.length > 1 ? 44 : 52 }}>{c.emoji}</div>
                    <div style={{ fontSize: drawn.length > 1 ? 16 : 20, fontWeight: 900, color: '#3b2f4a', marginTop: 4 }}>
                      {c.name}
                    </div>
                  </div>
                ))}
              </div>
              {!drawing && (
                <div style={{ fontSize: 13, fontWeight: 700, color: '#5b4a6a', marginTop: 8 }}>
                  🎟️ 쿠폰 {drawn.length > 1 ? `${drawn.length}장을 ` : ''}지갑에 담았어요!
                </div>
              )}
            </div>
          )}


          {allCorrect && !drawing && (rewardedThisRound || drawn.length > 0 || couponsLeftToday === 0) && (
            <div style={{ display: 'flex', gap: 10, marginTop: 12 }}>
              <button
                onClick={() => { setShowWallet(true); playClick(); }}
                style={{
                  flex: 1, padding: '13px 0', borderRadius: 14,
                  border: '2px solid #f0a868', background: 'white', color: '#d2823a',
                  fontSize: 15, fontWeight: 800, cursor: 'pointer', fontFamily: 'inherit',
                }}
              >🎟️ 쿠폰 보기</button>
              <button
                onClick={() => { practiceAgain(); playClick(); }}
                style={{
                  flex: 1, padding: '13px 0', borderRadius: 14,
                  border: '2px solid #7c4dff', background: 'white', color: '#7c4dff',
                  fontSize: 15, fontWeight: 800, cursor: 'pointer', fontFamily: 'inherit',
                }}
              >새 단어로 한 번 더 ✏️</button>
            </div>
          )}
        </div>
      )}

      {/* ── 오늘 끝 ── */}
      {progress.phase === 'done' && (
        <div style={card}>
          <div style={{ fontSize: 56, marginBottom: 8 }}>🌟</div>
          <div style={{ fontSize: 20, fontWeight: 900, color: '#27ae60', marginBottom: 8 }}>
            오늘 공부 다 했어요!
          </div>
          <div style={{ fontSize: 14, color: '#888', marginBottom: 18, lineHeight: 1.6 }}>
            내일 새로운 단어 10개가 기다려요.<br />
            더 하고 싶으면 한 번 더 연습할 수 있어요!
          </div>
          <button
            onClick={() => { practiceAgain(); playClick(); }}
            style={{
              width: '100%', padding: '15px 0', borderRadius: 16, border: 'none',
              background: 'linear-gradient(135deg,#667eea,#764ba2)', color: 'white',
              fontSize: 16, fontWeight: 800, cursor: 'pointer', fontFamily: 'inherit',
            }}
          >한 번 더 연습하기 ✏️</button>
          <button
            onClick={() => { setShowWallet(true); playClick(); }}
            style={{
              width: '100%', marginTop: 10, padding: '13px 0', borderRadius: 14,
              border: '2px solid #f0a868', background: 'white', color: '#d2823a',
              fontSize: 15, fontWeight: 800, cursor: 'pointer', fontFamily: 'inherit',
            }}
          >🎟️ 내 쿠폰 보기</button>
        </div>
      )}

      {/* 배운 단어 다시 듣기 — 문제를 푸는 동안에는 감춘다(답이 보이면 안 되므로) */}
      {(progress.phase === 'done' || (progress.phase === 'test' && testFinished)) && (
        <div style={{
          marginTop: 16, width: '100%', maxWidth: 360,
          background: 'rgba(255,255,255,0.75)', borderRadius: 18, padding: '12px 14px',
        }}>
          <div style={{ fontSize: 12, fontWeight: 800, color: '#8a7a9a', marginBottom: 8 }}>
            방금 배운 단어 (눌러서 다시 듣기)
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {words.map(w => (
              <button
                key={w.en}
                onClick={() => { speakWord(w.en); playClick(); }}
                style={{
                  background: 'white', border: 'none', borderRadius: 10,
                  padding: '6px 9px', fontSize: 12, fontWeight: 700, color: '#5b4b8a',
                  cursor: 'pointer', fontFamily: 'inherit',
                }}
              >
                {w.emoji} {w.en}
              </button>
            ))}
          </div>
        </div>
      )}

      {!speechSupported() && (
        <div style={{ marginTop: 12, fontSize: 12, color: '#8a7aa8', textAlign: 'center' }}>
          이 브라우저는 읽어주기를 지원하지 않아요.
        </div>
      )}

      {/* 엄마·아빠 메뉴 — 곱셈 문제를 맞혀야 열린다 */}
      <button
        onClick={() => { setParent('gate'); playClick(); }}
        style={{
          marginTop: 22, border: 'none', background: 'rgba(255,255,255,0.6)', borderRadius: 12,
          padding: '8px 14px', color: '#8a7a9a', fontSize: 13, fontWeight: 800,
          cursor: 'pointer', fontFamily: 'inherit',
        }}
      >👪 엄마·아빠 메뉴 🔒</button>
      {parent === 'gate' && (
        <ParentGate title="엄마·아빠 메뉴" onPass={() => setParent('open')} onCancel={() => setParent(null)} />
      )}
      {parent === 'open' && (
        <Suspense fallback={null}>
          <ParentScreen progress={progress} streak={streak} settings={settings}
            onChange={changeSettings} onClose={() => setParent(null)} />
        </Suspense>
      )}

      {/* 주간 칭찬 카드 — 새 주에 처음 열면 지난주 것을 한 번 보여준다 (오늘 미션 축하와 겹치지 않게) */}
      {weeklyDate && !celebrating && (
        <WeeklyCard log={readLog()} date={weeklyDate} name={settings.childName}
          title="지난주 칭찬 카드" onClose={() => setWeeklyDate(null)} />
      )}

      {gradUnit !== null && (
        <GradTest unit={gradUnit} name={settings.childName} today={isoToday()}
          onPass={() => { passGrad(gradUnit); addPoints(GRAD_STARS); }}
          onClose={() => setGradUnit(null)} />
      )}

      {celebrating && <MissionCelebration onClose={closeCelebration} />}

      {showUnits && (
        <UnitPicker
          current={plan.unit}
          onChoose={u => { chooseUnit(u); setIntroOpen(true); }}
          onClose={() => setShowUnits(false)}
        />
      )}

      {showWallet && (
        <CouponWallet
          coupons={progress.coupons}
          history={progress.history}
          piggy={progress.piggy}
          bigRewards={settings.bigRewards}
          approveUse={settings.approveUse}
          onUse={useCoupon}
          onTrade={tradeCoupon}
          onSave={saveToPiggy}
          onBuyBig={buyBigReward}
          onClose={() => setShowWallet(false)}
        />
      )}
      {showShop && (
        <Shop
          items={items}
          points={gameState.points}
          totalCorrect={gameState.totalCorrect}
          onBuy={buyItem}
          onEquip={equipItem}
          onClose={() => setShowShop(false)}
        />
      )}
    </div>
  );
}
