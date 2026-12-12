/**
 * 브라우저 음성 합성(Web Speech API)으로 알파벳/단어를 읽어준다.
 * 지원하지 않는 브라우저에서는 조용히 아무것도 하지 않는다(앱은 정상 동작).
 */

export function speechSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

/**
 * 목소리 목록은 비동기로 로드된다(처음엔 빈 배열일 수 있다).
 * 목록이 바뀔 때마다(voiceschanged) 다시 받아 둔다.
 */
let voiceCache: SpeechSynthesisVoice[] = [];

function refreshVoices(): SpeechSynthesisVoice[] {
  if (!speechSupported()) return [];
  try {
    voiceCache = window.speechSynthesis.getVoices() || [];
  } catch {
    voiceCache = [];
  }
  return voiceCache;
}

if (speechSupported()) {
  try {
    window.speechSynthesis.addEventListener('voiceschanged', () => { refreshVoices(); });
  } catch {}
}

/** 영어 목소리를 고른다. 아이용으로 또렷한 목소리를 우선 */
function pickEnglishVoice(): SpeechSynthesisVoice | null {
  if (!speechSupported()) return null;
  // 아직 목록을 못 받았으면 지금 한 번 더 시도한다
  const voices = voiceCache.length ? voiceCache : refreshVoices();
  if (!voices.length) return null;

  const en = voices.filter(v => v.lang && v.lang.toLowerCase().startsWith('en'));
  if (!en.length) return null;

  const preferred = ['samantha', 'google us english', 'karen', 'moira', 'aria', 'jenny', 'zira'];
  for (const name of preferred) {
    const found = en.find(v => v.name.toLowerCase().includes(name));
    if (found) return found;
  }
  return en.find(v => v.lang.toLowerCase() === 'en-us') ?? en[0];
}

/** 목소리 목록은 비동기로 로드되므로 미리 깨워둔다 */
export function warmUpVoices(): void {
  refreshVoices();
}

interface SpeakOptions {
  rate?: number;
  pitch?: number;
  onEnd?: () => void;
  /** 낱말을 읽기 시작할 때 (지원하는 목소리에서만 온다) — 글자 위치 */
  onBoundary?: (charIndex: number) => void;
}

/** 영어로 읽어주기 */
export function speak(text: string, { rate = 0.75, pitch = 1.15, onEnd, onBoundary }: SpeakOptions = {}): void {
  if (!speechSupported()) { onEnd?.(); return; }
  try {
    const synth = window.speechSynthesis;
    synth.cancel(); // 이전 발음이 남아있으면 끊고 새로 읽기

    const u = new SpeechSynthesisUtterance(text);

    // 목소리 지정은 실패해도 무시한다. 기기에 따라 할당이 막혀 있어도
    // 기본 목소리로는 읽어줄 수 있으므로 여기서 멈추면 안 된다.
    let voiceLang = 'en-US';
    try {
      const voice = pickEnglishVoice();
      if (voice) {
        u.voice = voice;
        voiceLang = voice.lang || voiceLang;
      }
    } catch {}
    u.lang = voiceLang;
    u.rate = rate;    // 아이가 따라할 수 있게 조금 천천히
    u.pitch = pitch;  // 살짝 높은 톤이 아이에게 친근함
    u.volume = 1;
    if (onEnd) {
      u.onend = () => onEnd();
      u.onerror = () => onEnd();
    }
    if (onBoundary) {
      u.onboundary = (e: SpeechSynthesisEvent) => { if (e.name === 'word' || e.name === undefined) onBoundary(e.charIndex); };
    }
    synth.speak(u);
  } catch {
    onEnd?.();
  }
}

/**
 * "A. A is for Apple." 처럼 글자 → 단어 순서로 읽어준다.
 * 글자 하나만 넘기면 발음이 뭉개지는 브라우저가 있어 문장으로 감싼다.
 */
export function speakLetterAndWord(letter: string, word: string): void {
  const upper = letter.toUpperCase();
  speak(`${upper}. ${upper} is for ${word}.`, { rate: 0.7 });
}

/** 글자만 읽기 */
export function speakLetter(letter: string): void {
  speak(`${letter.toUpperCase()}.`, { rate: 0.65 });
}

/** 단어만 읽기 */
export function speakWord(word: string): void {
  speak(word, { rate: 0.7 });
}

/** 문장 읽기 — 아이가 알아듣게 천천히 */
export function speakSentence(text: string): void {
  speak(text, { rate: 0.72 });
}

/** 첫소리 힌트 — 아이가 따라 들을 수 있게 아주 천천히 */
export function speakPhonics(phrase: string): void {
  speak(phrase, { rate: 0.55, pitch: 1.05 });
}

/**
 * 책 읽어 주기 — 아이가 따라 볼 수 있게 천천히.
 * onWord 로 지금 읽는 글자 위치를 알려 준다 (목소리가 지원할 때만).
 */
export function speakBook(text: string, onWord?: (charIndex: number) => void, onEnd?: () => void): void {
  speak(text, { rate: 0.68, onBoundary: onWord, onEnd });
}

/** 한국어 목소리 (한자 훈음 읽기용) */
function pickKoreanVoice(): SpeechSynthesisVoice | null {
  if (!speechSupported()) return null;
  const ko = window.speechSynthesis.getVoices().filter(v => v.lang && v.lang.toLowerCase().startsWith('ko'));
  return ko.find(v => /google|yuna|heami|sunhi/i.test(v.name)) ?? ko[0] ?? null;
}

/** 한국어로 읽기 — "흙 토" */
export function speakKo(text: string, onEnd?: () => void): void {
  if (!speechSupported()) { onEnd?.(); return; }
  try {
    const synth = window.speechSynthesis;
    synth.cancel();
    const u = new SpeechSynthesisUtterance(text);
    try { const v = pickKoreanVoice(); if (v) u.voice = v; } catch {}
    u.lang = 'ko-KR';
    u.rate = 0.85;
    u.pitch = 1.1;
    if (onEnd) { u.onend = () => onEnd(); u.onerror = () => onEnd(); }
    synth.speak(u);
  } catch { onEnd?.(); }
}
