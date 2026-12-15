import React, { useEffect, useState } from 'react';
import { HANJA_FONT } from './HanjaStory';
import { makeWorksheet, SheetQuestion } from './worksheet';
import { speakKo } from '../alphabet/speech';
import { touchActivity } from '../words/studyTime';
import { isoToday } from '../words/dates';
import { playClick, playCorrect, playStreak, playWrong } from '../utils/sounds';

/**
 * 📄 시험지 — 공책에 써서 푸는 연습 시험 모양.
 * 한 장(14문제)을 다 고른 뒤 '채점하기'를 누르면 빨간 펜으로 ⭕ / 빗금, 정답과 훈음을 적어 준다.
 */

const INK = '#2f2f3a';
const PENCIL = '#6d6d78';
const RED = '#d6403a';
const LINE = '#dbe4f0';

/** "지우와" / "하준과" — 이름 끝 글자에 받침이 있으면 '과' */
export function withWa(name: string): string {
  const last = name.charCodeAt(name.length - 1);
  if (last < 0xac00 || last > 0xd7a3) return `${name}와(과)`;
  return name + ((last - 0xac00) % 28 ? '과' : '와');
}

const hasHanja = (s: string) => /[一-鿿]/.test(s);
const NUM = '①②③④⑤';

const paper: React.CSSProperties = {
  width: '100%', maxWidth: 380, boxSizing: 'border-box', borderRadius: 6, padding: '18px 14px 22px 30px',
  background: `#fffdf8 repeating-linear-gradient(180deg, transparent 0 33px, ${LINE} 33px 34px)`,
  boxShadow: '0 6px 22px rgba(0,0,0,0.12)', position: 'relative', color: INK, textAlign: 'left',
  fontFamily: "'Nunito','Noto Sans KR',sans-serif",
};

/** 공책 왼쪽 스프링 구멍 */
function Rings() {
  return (
    <div aria-hidden style={{ position: 'absolute', left: 8, top: 14, bottom: 14, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
      {Array.from({ length: 14 }, (_, i) => (
        <div key={i} style={{ width: 12, height: 12, borderRadius: 99, background: '#e9e6df', boxShadow: 'inset 1px 1px 2px rgba(0,0,0,0.25)' }} />
      ))}
    </div>
  );
}

/** 문제 번호 — 채점 뒤 맞으면 빨간 동그라미, 틀리면 빗금 */
function Num({ n, mark }: { n: number; mark: 'right' | 'wrong' | null }) {
  return (
    <span style={{ position: 'relative', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 30, height: 30, flexShrink: 0 }}>
      <span style={{ fontSize: 17, fontWeight: 900 }}>{n}.</span>
      {mark === 'right' && (
        <span aria-label="맞았어요" style={{
          position: 'absolute', inset: -3, borderRadius: '50%', border: `2.5px solid ${RED}`, transform: 'rotate(-8deg)',
        }} />
      )}
      {mark === 'wrong' && (
        <span aria-label="틀렸어요" style={{
          position: 'absolute', left: 2, top: -6, fontSize: 34, lineHeight: 1, color: RED, fontWeight: 400, transform: 'rotate(8deg)',
        }}>╱</span>
      )}
    </span>
  );
}

/** 문장 — 낱말에 밑줄, 동그라미 글자는 연필로 동그라미 */
function Sentence({ s }: { s: NonNullable<SheetQuestion['sentence']> }) {
  return (
    <div style={{ fontSize: 17, fontWeight: 700, lineHeight: 2, wordBreak: 'keep-all' }}>
      {s.before}
      <span style={{ fontFamily: HANJA_FONT, fontSize: 25, fontWeight: 400, borderBottom: `2.5px solid ${INK}`, padding: '0 2px', margin: '0 2px' }}>
        {Array.from(s.word).map((c, i) => c === s.focus ? (
          <span key={i} style={{ display: 'inline-block', border: `2px solid ${INK}`, borderRadius: '50%', padding: '0 3px', lineHeight: 1.15 }}>{c}</span>
        ) : <span key={i}>{c}</span>)}
      </span>
      {s.after}
    </div>
  );
}

function Item({ n, sq, picked, graded, onPick }: {
  n: number; sq: SheetQuestion; picked?: string; graded: boolean; onPick: (c: string) => void;
}) {
  const { q } = sq;
  const ok = picked === q.answer;
  const mark = graded ? (ok ? 'right' : 'wrong') : null;
  return (
    <div style={{ padding: '10px 0 12px', borderBottom: `1px dashed ${LINE}` }}>
      <div style={{ display: 'flex', gap: 6, alignItems: 'flex-start' }}>
        <Num n={n} mark={mark} />
        <div style={{ flex: 1, minWidth: 0 }}>
          {sq.sentence ? <Sentence s={sq.sentence} /> : (
            <div style={{
              fontFamily: hasHanja(q.prompt) ? HANJA_FONT : 'inherit', fontSize: hasHanja(q.prompt) ? 38 : 21,
              fontWeight: hasHanja(q.prompt) ? 400 : 900, lineHeight: 1.3,
            }}>{q.prompt}</div>
          )}
          <div style={{ fontSize: 12, fontWeight: 800, color: PENCIL, margin: '2px 0 6px' }}>{q.ask}</div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px 8px' }}>
            {q.choices.map((c, i) => {
              const mine = picked === c;
              const showRight = graded && !ok && c === q.answer;
              return (
                <button key={c} onClick={() => !graded && onPick(c)} disabled={graded} style={{
                  border: mine ? `2px solid ${graded ? (ok ? RED : PENCIL) : PENCIL}` : showRight ? `2px dashed ${RED}` : '2px solid transparent',
                  borderRadius: '50%', background: 'rgba(255,255,255,0.7)', padding: hasHanja(c) ? '0 10px' : '5px 10px',
                  fontSize: hasHanja(c) ? 28 : 16, fontWeight: hasHanja(c) ? 400 : 800,
                  fontFamily: hasHanja(c) ? HANJA_FONT : 'inherit', color: showRight ? RED : INK,
                  cursor: graded ? 'default' : 'pointer', whiteSpace: 'nowrap',
                }}>
                  <span style={{ fontFamily: 'inherit', fontSize: 14, fontWeight: 900, marginRight: 3, color: showRight ? RED : PENCIL }}>{NUM[i]}</span>{c}
                </button>
              );
            })}
          </div>
          {graded && (
            <div style={{ marginTop: 6, color: RED, fontSize: 14, fontWeight: 800, lineHeight: 1.5, transform: 'rotate(-1deg)' }}>
              {!ok && (
                <span>
                  {picked ? '정답 ' : '안 골랐어요 · 정답 '}
                  <span style={{ fontFamily: hasHanja(q.answer) ? HANJA_FONT : 'inherit', fontSize: hasHanja(q.answer) ? 20 : 15 }}>{q.answer}</span>                </span>
              )}
              {sq.hints.filter(h => !(h.slice(1).trim() === q.answer)).length > 0 && (
                <span style={{ marginLeft: ok ? 0 : 8 }}>
                  {sq.hints.filter(h => !(h.slice(1).trim() === q.answer)).map(h => (
                    <span key={h} style={{ marginRight: 8, whiteSpace: 'nowrap' }}>
                      <span style={{ fontFamily: HANJA_FONT, fontSize: 17 }}>{h.slice(0, 1)}</span>{h.slice(1)}
                    </span>
                  ))}
                </span>
              )}
              <button onClick={() => { playClick(); speakKo(q.kind === 'find' ? q.prompt : q.answer); }} aria-label="정답 듣기" style={{
                border: 'none', background: 'none', cursor: 'pointer', fontSize: 15, padding: 0,
              }}>🔊</button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function Worksheet({ known, name, onFinish, onClose }: {
  known: Set<string>; name: string;
  onFinish: (score: number, total: number) => void;
  onClose: () => void;
}) {
  const [sheet, setSheet] = useState(() => makeWorksheet(known));
  const [picks, setPicks] = useState<Record<number, string>>({});
  const [graded, setGraded] = useState(false);
  const left = sheet.length - Object.keys(picks).length;
  const score = sheet.filter((sq, i) => picks[i] === sq.q.answer).length;

  useEffect(() => { window.scrollTo?.(0, 0); }, [sheet]);

  const grade = () => {
    touchActivity();
    setGraded(true);
    if (score === sheet.length) playStreak(); else if (score >= sheet.length * 0.7) playCorrect(); else playWrong();
    onFinish(score, sheet.length);
  };
  const fresh = () => { playClick(); setSheet(makeWorksheet(known)); setPicks({}); setGraded(false); };

  const part1 = sheet.filter(s => s.part === 1);
  return (
    <div style={paper}>
      <Rings />
      <div style={{ textAlign: 'center', fontSize: 19, fontWeight: 900, letterSpacing: 1, paddingBottom: 6, borderBottom: `2px solid ${INK}` }}>
        {name ? `${withWa(name)} ` : ''}8급 한자시험 연습
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12, fontWeight: 800, color: PENCIL, margin: '4px 0 6px' }}>
        <span>{isoToday()}</span>
        {graded && (
          <span style={{ color: RED, fontSize: 24, fontWeight: 900, transform: 'rotate(-6deg)', display: 'inline-block' }}>
            {score} / {sheet.length} {score === sheet.length ? '💯' : ''}
          </span>
        )}
      </div>

      <div style={{ fontSize: 14, fontWeight: 900, margin: '8px 0 2px' }}>※ 밑줄 친 한자어를 잘 보고 답하세요.</div>
      {part1.map((sq, i) => (
        <Item key={i} n={i + 1} sq={sq} picked={picks[i]} graded={graded}
          onPick={c => { playClick(); setPicks(p => ({ ...p, [i]: c })); }} />
      ))}

      <div style={{ fontSize: 14, fontWeight: 900, margin: '16px 0 2px' }}>※ 다음 한자를 보고 알맞은 정답을 고르시오.</div>
      {sheet.map((sq, i) => sq.part === 2 && (
        <Item key={i} n={i + 1} sq={sq} picked={picks[i]} graded={graded}
          onPick={c => { playClick(); setPicks(p => ({ ...p, [i]: c })); }} />
      ))}

      <div style={{ marginTop: 16, display: 'flex', flexDirection: 'column', gap: 8 }}>
        {!graded ? (
          <>
            <button onClick={() => { playClick(); grade(); }} disabled={left > 0} style={{
              padding: '13px 0', borderRadius: 12, border: 'none', fontSize: 16, fontWeight: 900, fontFamily: 'inherit',
              background: left > 0 ? '#e4e1da' : RED, color: left > 0 ? '#9a968c' : 'white', cursor: left > 0 ? 'default' : 'pointer',
            }}>{left > 0 ? `${left}문제 남았어요` : '채점하기 ✍️'}</button>
            {left > 0 && left < sheet.length && (
              <button onClick={() => { playClick(); grade(); }} style={{
                border: 'none', background: 'none', color: PENCIL, fontSize: 12, fontWeight: 800, cursor: 'pointer', fontFamily: 'inherit',
              }}>모르는 건 두고 채점할래요</button>
            )}
          </>
        ) : (
          <>
            <div style={{ textAlign: 'center', color: RED, fontSize: 15, fontWeight: 900 }}>
              {score === sheet.length ? '참 잘했어요! 💯' : score >= sheet.length * 0.7 ? '잘했어요! 틀린 것만 다시 보자 👍' : '빨간 글씨를 같이 읽어 보자 💪'}
            </div>
            <button onClick={fresh} style={{
              padding: '13px 0', borderRadius: 12, border: `2px solid ${INK}`, background: 'white', color: INK,
              fontSize: 16, fontWeight: 900, cursor: 'pointer', fontFamily: 'inherit',
            }}>새 시험지 📄</button>
          </>
        )}
        <button onClick={() => { playClick(); onClose(); }} style={{
          border: 'none', background: 'none', color: PENCIL, fontSize: 13, fontWeight: 800, cursor: 'pointer', fontFamily: 'inherit',
        }}>닫기</button>
      </div>
    </div>
  );
}
