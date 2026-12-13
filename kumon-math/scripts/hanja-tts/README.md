# 한자 탭 음성 파일 만들기

기기에 한국어 TTS 목소리가 없어도(예: 일부 갤럭시 탭) 한자 훈음("흙 토")과 낱말 읽기("토목")가
나오도록 미리 만든 녹음 파일을 앱에 넣는다. 앱은 `public/hanja-audio/manifest.json` 에 있는 문장이면
녹음 파일을 틀고, 없을 때만 기기 음성 합성으로 읽는다 (`src/alphabet/speech.ts` 의 `speakKo`).

## 엔진과 라이선스
- 엔진: [MeloTTS](https://github.com/myshell-ai/MeloTTS) (MyShell.ai) — 코드 MIT
- 모델: [myshell-ai/MeloTTS-Korean](https://huggingface.co/myshell-ai/MeloTTS-Korean) — MIT
- 오프라인(CPU)에서 돌아가고, 만든 파일은 앱에 넣어 배포해도 된다.
- 확인(받아 적기): OpenAI Whisper [openai/whisper-medium](https://huggingface.co/openai/whisper-medium) (transformers 로 실행) — MIT

## 파일
| 파일 | 하는 일 |
|---|---|
| `phrases.py` | `src/hanja/hanja.ts` 에서 30자 훈음 + 모든 낱말 읽기 + 소리 테스트 문장을 뽑는다 (같은 글자열은 한 번만) |
| `make_audio.py` | 훈음은 "흙, 토"처럼 쉼표를 넣어(아래 참고) MeloTTS 로 만들고 ffmpeg 로 앞뒤 무음 자르기·크기 맞추기 → 모노 24kHz mp3, `manifest.json` 갱신 |
| `verify.py` | Whisper 로 다시 받아 적어 원문과 비교(숫자 "4월"=사월, 표준 발음이 같으면 같음), `verify-report.json` 에 남긴다 |

## 다시 만드는 법 (리눅스, 파이썬 3.11, ffmpeg 필요)
MeloTTS(transformers 4.27 고정)와 Whisper(최신 transformers)는 가상환경을 따로 쓴다.
```bash
# 1) 만들기 환경
python3.11 -m venv melo && . melo/bin/activate
pip install torch torchaudio
pip install git+https://github.com/myshell-ai/MeloTTS.git
pip install python-mecab-ko "setuptools<70"   # g2pkk 형태소 분석기, librosa 의 pkg_resources
python -m unidic download   # MeloTTS 가 일본어 모듈도 불러온다. 막히면 unidic/dicdir 을 unidic_lite/dicdir 로 링크
python -m nltk.downloader cmudict averaged_perceptron_tagger averaged_perceptron_tagger_eng
export HF_HUB_DISABLE_XET=1   # 프록시 뒤에서 Hugging Face 모델 받기가 막힐 때
python make_audio.py               # 전부 새로
python make_audio.py 토목 "흙 토"   # 몇 개만 다시
deactivate

# 2) 확인 환경
python3.11 -m venv wh && . wh/bin/activate
pip install torch transformers g2pkk python-mecab-ko jamo nltk
python verify.py --bad-list bad.txt          # 전부 확인, 다르게 들린 문장을 bad.txt 에
```
다르게 들린 문장은 다시 만들어 본다(만들 때마다 조금씩 다르게 나온다): `python make_audio.py $(cat bad.txt)` → `python verify.py $(cat bad.txt)`.
그래도 다르면 `make_audio.py` 의 `SAY` 에 TTS 로 넣을 글자를 적어(문장부호·띄어쓰기 조정) 다시 만든다.
`hanja.ts` 에 글자나 낱말을 더하면 다시 돌려야 한다. 빠지면 `src/hanja/audio.test.ts` 가 실패해서 알려 준다.

## 왜 훈음에 쉼표를 넣나
MeloTTS 는 발음 변환에 g2pkk 를 쓰는데, "흙 토"처럼 띄어쓰기만 있으면 두 말을 이어 읽는 규칙을 적용해
"한 일"→[하닐], "다섯 오"→[다서도], "사람 인"→[사라민], "흙 토"→[흑포] 가 된다. 훈음은 글자마다 따로 읽어야 하므로
"한, 일"처럼 쉼표를 넣어 만든다(파일 이름·manifest 키는 원래 문장 그대로). 낱말("육십"→[육씹])은 표준 발음대로 둔다.
