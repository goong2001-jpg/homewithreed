import React, { useEffect, useState } from 'react';
import { Hanja, hunEum } from './hanja';
import { speakKo } from '../alphabet/speech';
import { touchActivity } from '../words/studyTime';
import { playClick } from '../utils/sounds';

/** 한자를 보여줄 글꼴 — 기기에 있는 명조(바탕)체를 먼저 쓴다 */
export const HANJA_FONT = "'Noto Serif KR','Noto Serif CJK KR','Batang','AppleMyungjo',serif";

const STAGES = ['그림', '선으로 그리면', '지금 글자'];

/**
 * 그림 이야기 — 그림이 글자로 바뀌는 과정을 세 단계로 보여준다.
 *   ① 그림  →  ② 선으로 그린 모양(한 획씩 그려진다)  →  ③ 지금 글자
 * 🔍 진짜 유래인지, 💡 기억을 돕는 이야기인지 표시한다.
 */
export default function HanjaStory({ h, autoPlay = true }: { h: Hanja; autoPlay?: boolean }) {
  const [stage, setStage] = useState(0);

  // 글자가 바뀌면 처음부터, 그리고 훈음을 읽어 준다
  useEffect(() => {
    setStage(0);
    if (!autoPlay) return;
    const t = setTimeout(() => speakKo(hunEum(h)), 300);
    return () => clearTimeout(t);
  }, [h, autoPlay]);

  const go = (s: number) => {
    playClick();
    touchActivity();
    setStage(s);
    if (s === 2) setTimeout(() => speakKo(hunEum(h)), 250);
  };

  const box: React.CSSProperties = { position: 'absolute', inset: 0, transition: 'opacity 0.5s, transform 0.5s' };

  return (
    <div>
      {/* 단계 표시 */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4, marginBottom: 8 }}>
        {STAGES.map((label, i) => (
          <React.Fragment key={label}>
            {i > 0 && <span style={{ color: '#c9bde6', fontWeight: 900 }}>→</span>}
            <button onClick={() => go(i)} style={{
              border: 'none', borderRadius: 10, padding: '5px 9px', fontSize: 12, fontWeight: 900,
              background: stage === i ? 'linear-gradient(135deg,#667eea,#764ba2)' : '#f2f0fa',
              color: stage === i ? 'white' : '#8a7a9a', cursor: 'pointer', fontFamily: 'inherit',
            }}>{i + 1}. {label}</button>
          </React.Fragment>
        ))}
      </div>

      {/* 그림 → 선 → 글자 */}
      <div style={{
        position: 'relative', width: 220, height: 220, margin: '0 auto', borderRadius: 24,
        background: stage === 0 ? '#ffffff' : '#fdf6e3', border: '3px solid #f1e4c8', overflow: 'hidden',
        transition: 'background 0.5s',
      }}>
        <svg viewBox="0 0 120 120" style={{ ...box, opacity: stage === 0 ? 1 : stage === 1 ? 0.18 : 0, padding: 8 }}
          dangerouslySetInnerHTML={{ __html: h.pic }} aria-hidden />
        {stage >= 1 && (
          <svg key={`old-${h.char}-${stage}`} viewBox="0 0 120 120" className={stage === 1 ? 'draw-old' : ''}
            style={{ ...box, opacity: stage === 1 ? 1 : 0.12, padding: 8 }}
            dangerouslySetInnerHTML={{ __html: h.old }} aria-hidden />
        )}
        {stage === 2 && (
          <div style={{
            ...box, display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: 150, fontFamily: HANJA_FONT, color: '#3b2f4a', animation: 'popIn 0.5s ease',
          }} aria-label={h.char}>{h.char}</div>
        )}
      </div>

      {/* 넘기는 버튼 */}
      <div style={{ marginTop: 10 }}>
        {stage < 2 ? (
          <button onClick={() => go(stage + 1)} style={{
            padding: '10px 22px', borderRadius: 14, border: 'none',
            background: 'linear-gradient(135deg,#f6d365,#fda085)', color: '#5b3a1a',
            fontSize: 16, fontWeight: 900, cursor: 'pointer', fontFamily: 'inherit',
          }}>{stage === 0 ? '선으로 바꿔 볼까? ✏️' : '글자로 변신! ✨'}</button>
        ) : (
          <button onClick={() => go(0)} style={{
            padding: '8px 16px', borderRadius: 12, border: '2px solid #e6e1f5', background: 'white',
            color: '#8a7a9a', fontSize: 13, fontWeight: 800, cursor: 'pointer', fontFamily: 'inherit',
          }}>🔁 처음부터 다시 보기</button>
        )}
      </div>

      {/* 훈음 */}
      <button onClick={() => { playClick(); speakKo(hunEum(h)); }} style={{
        margin: '12px auto 6px', display: 'block', border: 'none', background: 'none', cursor: 'pointer', fontFamily: 'inherit',
      }}>
        <span style={{ fontSize: 30, fontWeight: 900, color: '#5b4b8a' }}>
          {h.hun} <span style={{ color: '#e67e22' }}>{h.eum}</span>
        </span>
        <span style={{ fontSize: 18, marginLeft: 6 }}>🔊</span>
      </button>

      {/* 이야기 */}
      <div style={{
        background: h.kind === 'picture' ? '#eef7ff' : '#fff7e6', borderRadius: 16, padding: '10px 12px',
        textAlign: 'left', marginBottom: 8,
      }}>
        <div style={{ fontSize: 12, fontWeight: 900, color: h.kind === 'picture' ? '#2b6cb0' : '#b7791f', marginBottom: 4 }}>
          {h.kind === 'picture' ? '🔍 진짜 유래 — 그림에서 나온 글자' : '💡 기억 이야기 — 이렇게 외우면 쉬워요'}
        </div>
        <div style={{ fontSize: 15, fontWeight: 700, color: '#44405e', lineHeight: 1.5 }}>{h.story}</div>
        {h.note && <div style={{ fontSize: 13, fontWeight: 700, color: '#8a7a9a', marginTop: 6, lineHeight: 1.5 }}>{h.note}</div>}
      </div>

      {/* 활용 단어 */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, justifyContent: 'center' }}>
        {h.words.map(w => (
          <button key={w.hanja} onClick={() => { playClick(); speakKo(w.reading); }} style={{
            border: '2px solid #ece6f8', background: 'white', borderRadius: 12, padding: '5px 9px',
            cursor: 'pointer', fontFamily: 'inherit',
          }}>
            <span style={{ fontFamily: HANJA_FONT, fontSize: 18, fontWeight: 700, color: '#3b2f4a' }}>{w.hanja}</span>
            <span style={{ fontSize: 13, fontWeight: 800, color: '#e67e22', marginLeft: 4 }}>{w.reading}</span>
            <div style={{ fontSize: 11, color: '#999', fontWeight: 700 }}>{w.meaning}</div>
          </button>
        ))}
      </div>
    </div>
  );
}
