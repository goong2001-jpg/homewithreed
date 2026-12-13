"""만든 음성 파일을 음성 인식(OpenAI Whisper, Hugging Face 의 openai/whisper-small)으로 다시 받아 적어 원문과 같은지 확인한다.

    python verify.py              # 전부
    python verify.py --model openai/whisper-small   # 더 빠르지만 덜 정확

띄어쓰기·문장부호는 빼고 비교한다. 다르게 들린 것은 목록으로 보여 주고
verify-report.json 에 남긴다 → make_audio.py 의 SAY 로 고쳐 다시 만든다.
"""
import argparse
import json
import pathlib
import re

from phrases import ROOT

OUT = ROOT / "public" / "hanja-audio"


DIGITS = "영일이삼사오육칠팔구"
# 달 이름은 소리가 바뀐다: 6월 → 유월, 10월 → 시월
MONTH = {"6": "유", "10": "시"}


def sino(n: int) -> str:
    """99 까지의 숫자를 한자어 읽기로 (24 → 이십사)"""
    if n < 10:
        return DIGITS[n]
    tens, ones = divmod(n, 10)
    return ("" if tens == 1 else DIGITS[tens]) + "십" + (DIGITS[ones] if ones else "")


_g2p = None


def pron(t: str) -> str:
    """표준 발음으로 바꾼다 (흙 토 → 흑토). g2pkk 가 없으면 글자 그대로"""
    global _g2p
    try:
        if _g2p is None:
            from g2pkk import G2p
            _g2p = G2p()
        return _g2p(t)
    except Exception:
        return t


def norm(t: str) -> str:
    """음성 인식이 "4월", "10", "2층" 처럼 숫자로 적어도 한글 읽기로 바꾸고,
    소리가 같으면 같다고 본다 (흙 토 = 흑토). 띄어쓰기·문장부호는 뺀다"""
    t = re.sub(r"(\d+)월", lambda m: MONTH.get(m.group(1), sino(int(m.group(1)))) + "월", t)
    t = re.sub(r"\d+", lambda m: sino(int(m.group())) if int(m.group()) < 100 else m.group(), t)
    # 낱말마다 따로 발음을 구한다. 이어서 넣으면 "흙 토"→[흑포] 처럼 두 말이 이어 읽혀 버린다
    # (훈음 파일은 "흙, 토"처럼 띄어 만들었다 — make_audio.py 참고)
    return "".join(pron(w) for w in re.findall(r"[가-힣]+", t))


def load(path: pathlib.Path):
    """16kHz 로 읽고 앞뒤에 0.5초 무음을 붙인다 (아주 짧은 소리에서 같은 말을 되풀이해 적는 것을 막는다)"""
    import subprocess

    import numpy as np

    raw = subprocess.run(["ffmpeg", "-loglevel", "error", "-i", str(path), "-f", "f32le", "-ac", "1", "-ar", "16000", "-"],
                         check=True, capture_output=True).stdout
    a = np.frombuffer(raw, dtype=np.float32)
    pad = np.zeros(8000, dtype=np.float32)
    return {"raw": np.concatenate([pad, a, pad]), "sampling_rate": 16000}


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--model", default="openai/whisper-medium")
    ap.add_argument("only", nargs="*", help="이 문장만 확인")
    ap.add_argument("--bad-list", help="다르게 들린 문장을 한 줄에 하나씩 이 파일에 적는다 (다시 만들기용)")
    args = ap.parse_args()

    from transformers import pipeline

    asr = pipeline("automatic-speech-recognition", model=args.model, device="cpu")
    manifest = json.loads((OUT / "manifest.json").read_text(encoding="utf-8"))
    rows, bad = [], []
    for text, name in manifest.items():
        if args.only and text not in args.only:
            continue
        r = asr(load(OUT / name), generate_kwargs={"language": "korean", "task": "transcribe", "num_beams": 5})
        heard = r["text"].strip()
        ok = norm(heard) == norm(text)
        rows.append({"text": text, "file": name, "heard": heard, "ok": ok})
        print(("OK  " if ok else "DIFF"), text, "→", heard)
        if not ok:
            bad.append(rows[-1])
    report = pathlib.Path(__file__).with_name("verify-report.json")
    old = {r["text"]: r for r in json.loads(report.read_text(encoding="utf-8"))} if args.only and report.exists() else {}
    old.update({r["text"]: r for r in rows})
    report.write_text(json.dumps(sorted(old.values(), key=lambda r: r["text"]), ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    if args.bad_list:
        pathlib.Path(args.bad_list).write_text("".join(r["text"] + "\n" for r in bad), encoding="utf-8")
    print(f"\n같음 {len(rows) - len(bad)} / {len(rows)}, 다르게 들림 {len(bad)}")


if __name__ == "__main__":
    main()
