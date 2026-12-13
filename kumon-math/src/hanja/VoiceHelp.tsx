import React, { useEffect, useState } from 'react';
import { koreanVoices, onKoStatus, KoStatus, speakKo, speakWord, speechSupported } from '../alphabet/speech';
import { playClick } from '../utils/sounds';

/**
 * 한국어 읽기가 안 될 때 안내 — 기기에 한국어 목소리가 없거나 읽기가 시작되지 않으면 띄운다.
 * "🔊 소리 테스트"로 한국어·영어를 따로 들어 보고 무엇이 문제인지 알 수 있다.
 */
export default function VoiceHelp() {
  const [status, setStatus] = useState<KoStatus>('unknown');
  const [open, setOpen] = useState(false);
  const [voices, setVoices] = useState(() => koreanVoices().map(v => `${v.name} (${v.lang})`));

  useEffect(() => onKoStatus(setStatus), []);
  // 목소리 목록은 늦게 올 수 있다
  useEffect(() => {
    const t = setTimeout(() => setVoices(koreanVoices().map(v => `${v.name} (${v.lang})`)), 1500);
    return () => clearTimeout(t);
  }, [open]);

  // 녹음 파일로 읽기가 되면(status 'ok') 기기 음성이 없어도 안내를 띄우지 않는다
  const broken = status === 'failed' || (status !== 'ok' && !speechSupported());

  return (
    <div style={{ width: '100%', maxWidth: 380, marginBottom: 10 }}>
      {broken && !open && (
        <button onClick={() => { playClick(); setOpen(true); }} style={{
          width: '100%', padding: '10px 12px', borderRadius: 14, border: '2px solid #f6b26b', background: '#fff7e6',
          color: '#8a5a00', fontSize: 13, fontWeight: 900, cursor: 'pointer', fontFamily: 'inherit', textAlign: 'left',
        }}>🔇 이 기기에서 한국어 읽기가 안 되고 있어요. 눌러서 고치는 법 보기 →</button>
      )}
      {!broken && !open && (
        <button onClick={() => { playClick(); setOpen(true); }} style={{
          border: 'none', background: 'none', color: '#a99bc4', fontSize: 12, fontWeight: 800, cursor: 'pointer',
          fontFamily: 'inherit', padding: 0,
        }}>🔊 소리가 안 나와요?</button>
      )}
      {open && (
        <div style={{ background: 'white', borderRadius: 16, padding: '12px 14px', boxShadow: '0 4px 14px rgba(0,0,0,0.08)' }}>
          <div style={{ fontSize: 14, fontWeight: 900, color: '#44405e', marginBottom: 8 }}>🔊 소리 테스트</div>
          <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
            <button onClick={() => { playClick(); speakKo('흙 토, 나무 목'); }} style={testBtn}>🇰🇷 한국어 듣기</button>
            <button onClick={() => { playClick(); speakWord('apple'); }} style={testBtn}>🇺🇸 영어 듣기</button>
          </div>
          <div style={{ fontSize: 12, fontWeight: 800, color: status === 'ok' ? '#27ae60' : status === 'failed' ? '#e74c3c' : '#888', marginBottom: 6 }}>
            {status === 'ok' ? '✅ 한국어 읽기가 돼요!' : status === 'failed' ? '❌ 한국어 읽기가 시작되지 않았어요' : '한국어 듣기를 눌러 확인해 보세요'}
            {' · '}이 기기의 한국어 목소리 {voices.length}개
          </div>
          <div style={{ fontSize: 12, color: '#6b6b7d', lineHeight: 1.6 }}>
            <b>한국어만 안 나오면</b> 기기에 한국어 읽기 목소리가 없거나 꺼져 있는 거예요.<br />
            · 안드로이드: <b>설정 → 일반(일반 관리) → 텍스트 음성 변환(TTS)</b> → 기본 엔진을
            <b> "Google 음성 서비스"</b>로 고르고, 설정(⚙️)에서 <b>한국어 음성 데이터 설치</b><br />
            · 갤럭시: 삼성 TTS 엔진이면 ⚙️ → 언어 → <b>한국어</b> 다운로드<br />
            · 아이패드: 설정 → 손쉬운 사용 → 읽기 및 말하기 → 음성 → <b>한국어</b> 다운로드<br />
            설치한 뒤 이 앱을 완전히 닫았다가 다시 열어 주세요.<br />
            <b>영어도 안 나오면</b> 미디어 볼륨과 무음 모드를 확인해 주세요.
          </div>
          <button onClick={() => { playClick(); setOpen(false); }} style={{
            marginTop: 8, border: 'none', background: '#f2f0fa', color: '#7c4dff', borderRadius: 10, padding: '7px 12px',
            fontSize: 12, fontWeight: 900, cursor: 'pointer', fontFamily: 'inherit',
          }}>닫기</button>
        </div>
      )}
    </div>
  );
}

const testBtn: React.CSSProperties = {
  flex: 1, padding: '10px 0', borderRadius: 12, border: '2px solid #7c4dff', background: 'white', color: '#7c4dff',
  fontSize: 14, fontWeight: 900, cursor: 'pointer', fontFamily: 'inherit',
};
