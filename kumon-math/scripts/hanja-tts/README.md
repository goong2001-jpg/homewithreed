# 한자 탭 음성 파일 만들기

기기에 한국어 TTS 목소리가 없어도(예: 일부 갤럭시 탭) 한자 훈음("흙 토")과 낱말 읽기("토목")가
나오도록 미리 만든 녹음 파일을 앱에 넣는다. 앱은 `public/hanja-audio/manifest.json` 에 있는 문장이면
녹음 파일을 틀고, 없을 때만 기기 음성 합성으로 읽는다 (`src/alphabet/speech.ts` 의 `speakKo`).

## 엔진과 라이선스
- 엔진: [MeloTTS](https://github.com/myshell-ai/MeloTTS) (MyShell.ai) — 코드 MIT
- 모델: [myshell-ai/MeloTTS-Korean](https://huggingface.co/myshell-ai/MeloTTS-Korean) — MIT
- 오프라인(CPU)에서 돌아가고, 만든 파일은 앱에 넣어 배포해도 된다.
- 확인(받아 적기): [openai-whisper](https://github.com/openai/whisper) — MIT

## 파일
| 파일 | 하는 일 |
|---|---|
| `phrases.py` | `src/hanja/hanja.ts` 에서 30자 훈음 + 모든 낱말 읽기 + 소리 테스트 문장을 뽑는다 (같은 글자열은 한 번만) |
| `make_audio.py` | MeloTTS 로 만들고 ffmpeg 로 앞뒤 무음 자르기·크기 맞추기 → 모노 24kHz mp3, `manifest.json` 갱신 |
| `verify.py` | whisper 로 다시 받아 적어 원문과 비교, `verify-report.json` 에 남긴다 |

## 다시 만드는 법 (리눅스, 파이썬 3.11, ffmpeg 필요)
```bash
python3.11 -m venv .venv && . .venv/bin/activate
pip install torch torchaudio
pip install git+https://github.com/myshell-ai/MeloTTS.git
python -m unidic download          # MeloTTS 가 일본어 모듈도 불러와서 필요
pip install openai-whisper         # 받아 적기 확인용

python make_audio.py               # 전부 새로
python verify.py                   # 받아 적기 확인
python make_audio.py 토목 "흙 토"   # 몇 개만 다시
```
`hanja.ts` 에 글자나 낱말을 더하면 다시 돌려야 한다. 빠지면 `src/hanja/audio.test.ts` 가 실패해서 알려 준다.
다르게 들리는 문장은 `make_audio.py` 의 `SAY` 에 TTS 로 넣을 글자를 적어(문장부호·띄어쓰기 조정) 다시 만든다.
