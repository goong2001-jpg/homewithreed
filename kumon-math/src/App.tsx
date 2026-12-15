import React, { Suspense, lazy, useEffect, useState } from 'react';
import './App.css';
import WordScreen from './screens/WordScreen';
import Loading from './components/Loading';
import { playClick } from './utils/sounds';
import { startStudyTimer } from './words/studyTime';
import { HANJA_ONLY } from './edition';

// 기본 탭(영어 단어)만 바로 싣고, 나머지 화면은 그 탭을 눌렀을 때 따로 내려받는다 (번들 다이어트)
const PlayScreen = lazy(() => import('./screens/PlayScreen'));
const BookScreen = lazy(() => import('./screens/BookScreen'));
const HanjaScreen = lazy(() => import('./screens/HanjaScreen'));
const MathScreen = lazy(() => import('./screens/MathScreen'));
const AlphabetScreen = lazy(() => import('./screens/AlphabetScreen'));

/**
 * ─────────────────────────────────────────────────────────────
 *  보여줄 놀이를 켜고 끄는 스위치입니다.
 *  true 로 바꾸면 그 놀이가 위쪽 탭에 다시 나타납니다.
 *  (코드는 모두 그대로 남아 있어 언제든 되살릴 수 있습니다)
 * ─────────────────────────────────────────────────────────────
 */
const SHOW_MATH = false;      // 🧮 수학놀이
const SHOW_ALPHABET = false;  // 🔤 알파벳 쓰기
const SHOW_WORDS = true;      // 📖 영어 단어
const SHOW_BOOKS = true;      // 📚 책장 (배운 소리로 읽는 이야기책)
const SHOW_HANJA = true;      // 🈶 한자 (대한검정회 8급)
const SHOW_PLAY = true;       // 🎮 놀이터 (배운 단어로 하는 놀이)

type Tab = 'math' | 'alphabet' | 'words' | 'books' | 'hanja' | 'play';

const TAB_KEY = 'active_tab';

const ALL_TABS: { id: Tab; label: string; emoji: string; show: boolean }[] = [
  { id: 'words', label: '영어', emoji: '📖', show: SHOW_WORDS },
  { id: 'books', label: '책장', emoji: '📚', show: SHOW_BOOKS },
  { id: 'hanja', label: '한자', emoji: '🈶', show: SHOW_HANJA },
  { id: 'play', label: '놀이터', emoji: '🎮', show: SHOW_PLAY },
  { id: 'alphabet', label: '알파벳', emoji: '🔤', show: SHOW_ALPHABET },
  { id: 'math', label: '수학놀이', emoji: '🧮', show: SHOW_MATH },
];

// 지금 보여줄 탭만 골라둔다
const TABS = ALL_TABS.filter(t => t.show);
const DEFAULT_TAB: Tab = TABS[0]?.id ?? 'words';

export default function App() {
  // 공부 시간 재기 (영어 30분) — 앱 전체에서 하나만 돈다
  useEffect(() => startStudyTimer(), []);

  const [tab, setTab] = useState<Tab>(() => {
    try {
      const saved = localStorage.getItem(TAB_KEY);
      // 감춘 탭이 저장돼 있어도 무시하고 보이는 탭으로 시작한다
      if (TABS.some(t => t.id === saved)) return saved as Tab;
    } catch {}
    return DEFAULT_TAB;
  });

  const select = (id: Tab) => {
    setTab(id);
    playClick();
    try { localStorage.setItem(TAB_KEY, id); } catch {}
  };

  // 친구들에게 나눠 주는 한자 배포판 — 탭 없이 한자 화면만
  if (HANJA_ONLY) {
    return (
      <div style={{ fontFamily: "'Nunito', 'Noto Sans KR', sans-serif" }}>
        <Suspense fallback={<Loading />}><HanjaScreen /></Suspense>
      </div>
    );
  }

  return (
    <div style={{ fontFamily: "'Nunito', 'Noto Sans KR', sans-serif" }}>
      {/* 상단 탭 — 보여줄 놀이가 둘 이상일 때만 표시 */}
      {TABS.length > 1 && (
        <div style={{
          position: 'sticky', top: 0, zIndex: 90,
          background: 'rgba(255,255,255,0.92)',
          backdropFilter: 'blur(8px)',
          WebkitBackdropFilter: 'blur(8px)',
          boxShadow: '0 2px 12px rgba(0,0,0,0.08)',
          padding: '8px 12px',
          display: 'flex', justifyContent: 'center',
        }}>
          <div style={{ display: 'flex', gap: 8, width: '100%', maxWidth: 380 }}>
            {TABS.map(t => {
              const active = tab === t.id;
              return (
                <button
                  key={t.id}
                  onClick={() => select(t.id)}
                  style={{
                    flex: 1, padding: '11px 4px', borderRadius: 14, border: 'none',
                    background: active
                      ? 'linear-gradient(135deg, #667eea, #764ba2)'
                      : '#f0eef8',
                    color: active ? 'white' : '#6b6b7d',
                    fontSize: 15, fontWeight: 800, cursor: 'pointer',
                    fontFamily: 'inherit',
                    boxShadow: active ? '0 4px 12px rgba(118,75,162,0.35)' : 'none',
                    transition: 'all 0.2s',
                  }}
                >
                  {t.emoji} {t.label}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* 화면 — 각 놀이는 서로 독립적으로 동작 */}
      <Suspense fallback={<Loading />}>
        {tab === 'math' && SHOW_MATH && <MathScreen />}
        {tab === 'alphabet' && SHOW_ALPHABET && <AlphabetScreen />}
        {tab === 'words' && SHOW_WORDS && <WordScreen />}
        {tab === 'books' && SHOW_BOOKS && <BookScreen />}
        {tab === 'hanja' && SHOW_HANJA && <HanjaScreen />}
        {tab === 'play' && SHOW_PLAY && <PlayScreen />}
      </Suspense>
    </div>
  );
}
