"""한자 탭 한국어 음성 파일 만들기 — MeloTTS 한국어 모델(myshell-ai/MeloTTS-Korean, MIT).

결과: public/hanja-audio/*.mp3 (모노 24kHz) + public/hanja-audio/manifest.json ({문장: 파일 이름})
기기에 한국어 목소리가 없어도 앱이 이 파일을 틀어 준다 (src/alphabet/speech.ts speakKo).

다시 만드는 법은 README.md(이 폴더) 참고.
    python make_audio.py            # 전부 새로 만들기
    python make_audio.py 토목 "흙 토"  # 몇 개만 다시 만들기
"""
import hashlib
import json
import pathlib
import subprocess
import sys
import tempfile

from phrases import ROOT, phrases

OUT = ROOT / "public" / "hanja-audio"
SPEED = 0.8  # 아이가 따라 하기 좋게 조금 천천히 (1.0 = 보통)

# 받아 적기(verify.py)에서 다르게 들린 문장은 여기서 TTS 에 넣을 글자를 바꿔 다시 만든다.
# 파일 이름과 manifest 의 키는 원래 문장 그대로다.
SAY = {
    # "문장": "TTS 에 넣을 글자",
}


def tts_text(text: str) -> str:
    """TTS 에 넣을 글자. 훈음은 "흙, 토" 처럼 쉼표로 띄운다.
    띄어쓰기만 두면 발음 변환(g2pkk)이 두 말을 이어 읽어 "한 일"→"하 닐", "다섯 오"→"다서 도",
    "흙 토"→"흑 포" 가 되어 버린다. 쉼표가 있으면 글자마다 따로, 표기대로("여섯, 륙") 읽는다."""
    if text in SAY:
        return SAY[text]
    parts = [p.strip().replace(" ", ", ") for p in text.split(",")]
    return ". ".join(parts)


def file_name(text: str) -> str:
    return "h-" + hashlib.sha1(text.encode("utf-8")).hexdigest()[:10] + ".mp3"


def encode(wav: pathlib.Path, mp3: pathlib.Path) -> None:
    # 앞뒤 무음 자르기 → 시작 여유 0.08초 → 크기 맞추기 → 모노 24kHz mp3
    af = (
        "silenceremove=start_periods=1:start_threshold=-45dB,areverse,"
        "silenceremove=start_periods=1:start_threshold=-45dB,areverse,"
        "adelay=80,apad=pad_dur=0.15,loudnorm=I=-16:TP=-1.5"
    )
    subprocess.run(
        ["ffmpeg", "-y", "-loglevel", "error", "-i", str(wav), "-af", af,
         "-ac", "1", "-ar", "24000", "-codec:a", "libmp3lame", "-b:a", "48k", str(mp3)],
        check=True,
    )


def main(only: list[str]) -> None:
    from melo.api import TTS  # MeloTTS — 설치는 README 참고

    tts = TTS(language="KR", device="cpu")
    speaker = tts.hps.data.spk2id["KR"]
    OUT.mkdir(parents=True, exist_ok=True)
    manifest_path = OUT / "manifest.json"
    manifest = json.loads(manifest_path.read_text(encoding="utf-8")) if manifest_path.exists() else {}

    todo = phrases()
    if only:
        todo = [p for p in todo if p in only]
    with tempfile.TemporaryDirectory() as tmp:
        for i, text in enumerate(todo, 1):
            name = file_name(text)
            wav = pathlib.Path(tmp) / "out.wav"
            tts.tts_to_file(tts_text(text), speaker, str(wav), speed=SPEED, quiet=True)
            encode(wav, OUT / name)
            manifest[text] = name
            print(f"[{i}/{len(todo)}] {text} → {name}")

    # 지금 데이터에 없는 문장·파일은 지운다
    keep = set(phrases())
    manifest = {k: v for k, v in manifest.items() if k in keep}
    for f in OUT.glob("*.mp3"):
        if f.name not in manifest.values():
            f.unlink()
    manifest_path.write_text(json.dumps(dict(sorted(manifest.items())), ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    total = sum(f.stat().st_size for f in OUT.glob("*.mp3"))
    print(f"파일 {len(manifest)}개, {total / 1024:.0f} KB")


if __name__ == "__main__":
    main(sys.argv[1:])
