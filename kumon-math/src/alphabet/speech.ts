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
  if (koAudio) stopKoAudio(); // 한국어 녹음이 나오고 있으면 멈춘다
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

// ── 한국어 읽기 (한자 훈음) ─────────────────────────────────────
// 기기마다 한국어 목소리 상황이 달라서, 영어보다 조심스럽게 읽는다.
//  - 목소리 목록이 아직 비어 있으면 잠깐 기다렸다가 읽는다
//  - 읽던 소리가 있을 때만 끊는다 (일부 안드로이드는 끊자마자 읽으면 무시한다)
//  - 1.5초 안에 읽기가 시작되지 않으면 목소리를 지정하지 않고 한 번 더 시도한다
//  - 그래도 안 되면 "한국어 읽기 실패"로 알려 화면이 안내를 띄운다

/** 'ko_KR' 같은 표기도 'ko-kr' 로 맞춘다 */
const normLang = (l: string) => (l || '').toLowerCase().replace('_', '-');

/** 기기에 있는 한국어 목소리 */
export function koreanVoices(): SpeechSynthesisVoice[] {
  if (!speechSupported()) return [];
  const voices = voiceCache.length ? voiceCache : refreshVoices();
  return voices.filter(v => normLang(v.lang).startsWith('ko'));
}

function pickKoreanVoice(): SpeechSynthesisVoice | null {
  const ko = koreanVoices();
  return ko.find(v => v.localService) ?? ko.find(v => /google|yuna|heami|sunhi|samsung/i.test(v.name)) ?? ko[0] ?? null;
}

export type KoStatus = 'unknown' | 'ok' | 'failed';
let koStatus: KoStatus = 'unknown';
const koListeners = new Set<(s: KoStatus) => void>();
function setKoStatus(s: KoStatus) {
  if (koStatus === s) return;
  koStatus = s;
  koListeners.forEach(fn => { try { fn(s); } catch {} });
}
/** 한국어 읽기가 된 적이 있는지 / 실패했는지 — 화면이 안내를 띄우는 데 쓴다 */
export function onKoStatus(fn: (s: KoStatus) => void): () => void {
  koListeners.add(fn);
  fn(koStatus);
  return () => { koListeners.delete(fn); };
}

/** 읽는 중인 소리 — 가비지 컬렉션으로 사라지면 끝 알림이 안 오는 브라우저가 있어 붙잡아 둔다 */
let current: SpeechSynthesisUtterance | null = null;

function waitVoices(ms: number): Promise<void> {
  return new Promise(resolve => {
    if (!speechSupported() || refreshVoices().length) { resolve(); return; }
    const synth = window.speechSynthesis;
    const done = () => { synth.removeEventListener('voiceschanged', done); resolve(); };
    synth.addEventListener('voiceschanged', done);
    setTimeout(done, ms);
  });
}

function sayKo(text: string, withVoice: boolean, onEnd: (() => void) | undefined, failOnce: () => void): void {
  const synth = window.speechSynthesis;
  let failed = false;
  const onFail = () => { if (!failed) { failed = true; failOnce(); } };
  if (synth.speaking || synth.pending) synth.cancel();
  const u = new SpeechSynthesisUtterance(text);
  if (withVoice) { try { const v = pickKoreanVoice(); if (v) u.voice = v; } catch {} }
  u.lang = 'ko-KR';
  u.rate = 0.85;
  u.pitch = 1.1;
  u.volume = 1;
  let started = false;
  u.onstart = () => { started = true; setKoStatus('ok'); };
  u.onend = () => { if (current === u) current = null; onEnd?.(); };
  u.onerror = e => {
    if (current === u) current = null;
    // 다른 소리로 바꾸느라 끊긴 건 실패가 아니다
    if ((e as SpeechSynthesisErrorEvent).error === 'interrupted' || (e as SpeechSynthesisErrorEvent).error === 'canceled') { onEnd?.(); return; }
    if (!started) onFail(); else onEnd?.();
  };
  current = u;
  synth.speak(u);
  setTimeout(() => { if (!started && current === u) onFail(); }, 1500);
}

// ── 미리 만든 음성 파일 (public/hanja-audio) ─────────────────────
// 기기에 한국어 목소리가 없어도 읽어 줄 수 있게, 한자 훈음·낱말은 녹음 파일을 먼저 튼다.
// manifest.json 은 { "흙 토": "xxxx.mp3", ... } — scripts/hanja-tts 로 만든다.

const AUDIO_BASE = `${process.env.PUBLIC_URL || ''}/hanja-audio/`;
let manifest: Record<string, string> | null = null;
let manifestLoad: Promise<Record<string, string>> | null = null;

/** 문장 → 녹음 파일 이름 목록을 한 번만 받아 둔다 (실패하면 빈 목록 — 기기 음성으로 넘어간다) */
export function loadKoAudioManifest(): Promise<Record<string, string>> {
  if (manifest) return Promise.resolve(manifest);
  if (!manifestLoad) {
    manifestLoad = (typeof fetch === 'function'
      ? fetch(`${AUDIO_BASE}manifest.json`).then(r => (r.ok ? r.json() : {})).catch(() => ({}))
      : Promise.resolve({})
    ).then((m: unknown) => {
      manifest = m && typeof m === 'object' ? (m as Record<string, string>) : {};
      return manifest;
    });
  }
  return manifestLoad;
}

// 앱을 열 때 미리 받아 두면 첫 글자부터 바로 녹음이 나온다
if (typeof window !== 'undefined' && typeof fetch === 'function' && process.env.NODE_ENV !== 'test') { loadKoAudioManifest(); }

/** 목록을 기다리되 너무 오래(느린 망) 걸리면 기기 음성으로 넘어간다 */
function manifestWithin(ms: number): Promise<Record<string, string>> {
  return Promise.race([loadKoAudioManifest(), new Promise<Record<string, string>>(r => setTimeout(() => r(manifest || {}), ms))]);
}

/** "흙 토" / "흙 토." 처럼 문장부호·띄어쓰기가 조금 달라도 같은 파일을 찾는다 */
const koKey = (t: string) => t.replace(/[.,!?~·]/g, ' ').replace(/\s+/g, ' ').trim();

function audioFileFor(text: string, m: Record<string, string>): string | null {
  if (m[text]) return m[text];
  const k = koKey(text);
  for (const key of Object.keys(m)) if (koKey(key) === k) return m[key];
  return null;
}

/** 지금 재생 중인 녹음 — 새 소리를 틀면 멈춘다 */
let koAudio: HTMLAudioElement | null = null;
let koAudioEnd: (() => void) | null = null;

export function stopKoAudio(): void {
  const a = koAudio;
  const end = koAudioEnd;
  koAudio = null;
  koAudioEnd = null;
  if (a) { try { a.pause(); } catch {} }
  end?.();
}

/** 녹음 파일 재생. 재생을 못 하면 false 로 알려 기기 음성으로 넘어가게 한다 */
function playKoFile(file: string, onEnd: (() => void) | undefined, onFail: () => void): void {
  if (typeof Audio === 'undefined') { onFail(); return; }
  stopKoAudio();
  if (speechSupported()) { try { const s = window.speechSynthesis; if (s.speaking || s.pending) s.cancel(); } catch {} }
  let a: HTMLAudioElement;
  try { a = new Audio(AUDIO_BASE + file); } catch { onFail(); return; }
  let finished = false;
  const finish = () => {
    if (finished) return;
    finished = true;
    if (koAudio === a) { koAudio = null; koAudioEnd = null; }
    onEnd?.();
  };
  let started = false;
  const fail = () => {
    if (finished) return;
    finished = true;
    if (koAudio === a) { koAudio = null; koAudioEnd = null; }
    if (started) onEnd?.(); else onFail();
  };
  koAudio = a;
  koAudioEnd = finish; // 다른 소리로 바뀌어 멈춰도 끝 알림은 보낸다
  a.onplaying = () => { started = true; setKoStatus('ok'); };
  a.onended = finish;
  a.onerror = fail;
  // 화면을 아직 한 번도 누르지 않아 자동 재생이 막힌 것(NotAllowedError)은 파일 문제가 아니다.
  // 기기 음성으로 넘기면 한국어 목소리가 없는 기기에서 "읽기 실패" 안내가 잘못 뜨므로 조용히 끝낸다.
  const rejected = (e: unknown) => {
    if (e && (e as { name?: string }).name === 'NotAllowedError') finish();
    else fail();
  };
  try {
    const p = a.play();
    if (p && typeof p.catch === 'function') p.catch(rejected);
  } catch (e) { rejected(e); }
}

/** 한국어로 읽기 — "흙 토". 녹음 파일이 있으면 그걸 틀고, 없을 때만 기기 음성으로 읽는다 */
export function speakKo(text: string, onEnd?: () => void): void {
  manifestWithin(1500).then(m => {
    const file = audioFileFor(text, m);
    if (file) playKoFile(file, onEnd, () => speakKoSynth(text, onEnd));
    else speakKoSynth(text, onEnd);
  }).catch(() => speakKoSynth(text, onEnd));
}

/** 기기 음성(Web Speech)으로 한국어 읽기 */
function speakKoSynth(text: string, onEnd?: () => void): void {
  if (!speechSupported()) { setKoStatus('failed'); onEnd?.(); return; }
  try {
    waitVoices(1200).then(() => {
      let tried = false;
      const fail = () => {
        if (tried) { setKoStatus('failed'); onEnd?.(); return; }
        tried = true;
        // 목소리를 지정하지 않고 기기 기본(한국어)으로 한 번 더
        try { sayKo(text, false, onEnd, () => { setKoStatus('failed'); onEnd?.(); }); } catch { setKoStatus('failed'); onEnd?.(); }
      };
      try { sayKo(text, true, onEnd, fail); } catch { fail(); }
    });
  } catch { setKoStatus('failed'); onEnd?.(); }
}
