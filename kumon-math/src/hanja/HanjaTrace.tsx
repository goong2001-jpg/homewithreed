import React, { useEffect, useRef, useState } from 'react';
import HanziWriter, { CharacterJson } from 'hanzi-writer';
import strokes from './strokes.json';
import { touchActivity } from '../words/studyTime';
import { playClick, playCorrect, playWrong } from '../utils/sounds';

const DATA = strokes as unknown as Record<string, CharacterJson>;

const SIZE = 240;

/**
 * 따라 쓰기 — 획순 보기와 손가락으로 따라 쓰기.
 * 획순 자료: Make Me a Hanzi / hanzi-writer-data (Arphic Public License, public/licenses/ARPHICPL.txt)
 */
export default function HanjaTrace({ char, onDone }: { char: string; onDone?: () => void }) {
  const host = useRef<HTMLDivElement>(null);
  const writer = useRef<HanziWriter | null>(null);
  const [mode, setMode] = useState<'watch' | 'write' | 'done'>('watch');
  const [mistakes, setMistakes] = useState(0);
  const [ready, setReady] = useState(true);

  useEffect(() => {
    if (!host.current) return;
    host.current.innerHTML = '';
    if (!DATA[char]) { setReady(false); return; }
    setReady(true);
    const w = HanziWriter.create(host.current, char, {
      width: SIZE, height: SIZE, padding: 18,
      showOutline: true, showCharacter: true,
      strokeColor: '#3b2f4a', outlineColor: '#e4dcf3', drawingColor: '#7c4dff', highlightColor: '#f39c12',
      drawingWidth: 26, strokeAnimationSpeed: 0.9, delayBetweenStrokes: 350,
      charDataLoader: (_c, onLoad) => onLoad(DATA[char]),
    });
    writer.current = w;
    setMode('watch');
    setMistakes(0);
    const t = setTimeout(() => w.animateCharacter(), 300);
    return () => { clearTimeout(t); try { w.cancelQuiz(); } catch {} writer.current = null; };
  }, [char]);

  const watch = () => {
    playClick();
    touchActivity();
    const w = writer.current;
    if (!w) return;
    try { w.cancelQuiz(); } catch {}
    setMode('watch');
    w.showCharacter();
    w.animateCharacter();
  };

  const write = () => {
    playClick();
    touchActivity();
    const w = writer.current;
    if (!w) return;
    setMode('write');
    setMistakes(0);
    w.hideCharacter();
    w.quiz({
      showHintAfterMisses: 2,
      onCorrectStroke: () => touchActivity(),
      onMistake: () => { touchActivity(); playWrong(); setMistakes(m => m + 1); },
      onComplete: () => { playCorrect(); setMode('done'); onDone?.(); },
    });
  };

  if (!ready) return <div style={{ fontSize: 13, color: '#999' }}>이 글자의 획순 자료가 없어요.</div>;

  return (
    <div>
      <div style={{ position: 'relative', width: SIZE, height: SIZE, margin: '0 auto', borderRadius: 18, background: '#fffdf6', border: '3px solid #f1e4c8' }}>
        {/* 쓰기 칸 안내선 (米 모양) */}
        <svg width={SIZE} height={SIZE} style={{ position: 'absolute', inset: 0 }} aria-hidden>
          <g stroke="#f0d9b5" strokeWidth={1.5} strokeDasharray="5 5">
            <line x1={0} y1={SIZE / 2} x2={SIZE} y2={SIZE / 2} />
            <line x1={SIZE / 2} y1={0} x2={SIZE / 2} y2={SIZE} />
            <line x1={0} y1={0} x2={SIZE} y2={SIZE} />
            <line x1={SIZE} y1={0} x2={0} y2={SIZE} />
          </g>
        </svg>
        <div ref={host} style={{ position: 'absolute', inset: 0, touchAction: 'none' }} data-testid="hanja-trace" />
      </div>
      <div style={{ fontSize: 13, fontWeight: 800, minHeight: 20, margin: '8px 0', color: mode === 'done' ? '#27ae60' : '#a35f12' }}>
        {mode === 'watch' && '👀 획순을 잘 보고, 따라 써 봐!'}
        {mode === 'write' && (mistakes >= 2 ? '💡 반짝이는 곳부터 순서대로 그어 봐!' : '✍️ 순서대로 한 획씩 그어 봐!')}
        {mode === 'done' && '⭕ 잘 썼어!'}
      </div>
      <div style={{ display: 'flex', gap: 8, justifyContent: 'center' }}>
        <button onClick={watch} style={{
          padding: '10px 14px', borderRadius: 12, border: '2px solid #7c4dff', background: 'white', color: '#7c4dff',
          fontSize: 14, fontWeight: 800, cursor: 'pointer', fontFamily: 'inherit',
        }}>👀 획순 보기</button>
        <button onClick={write} style={{
          padding: '10px 14px', borderRadius: 12, border: 'none', background: 'linear-gradient(135deg,#667eea,#764ba2)',
          color: 'white', fontSize: 14, fontWeight: 900, cursor: 'pointer', fontFamily: 'inherit',
        }}>{mode === 'done' ? '✍️ 한 번 더 쓰기' : '✍️ 따라 쓰기'}</button>
      </div>
    </div>
  );
}
