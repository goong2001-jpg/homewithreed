"""만든 음성 파일을 음성 인식(openai-whisper)으로 다시 받아 적어 원문과 같은지 확인한다.

    python verify.py              # 전부
    python verify.py --model small

띄어쓰기·문장부호는 빼고 비교한다. 다르게 들린 것은 목록으로 보여 주고
verify-report.json 에 남긴다 → make_audio.py 의 SAY 로 고쳐 다시 만든다.
"""
import argparse
import json
import pathlib
import re

from phrases import ROOT

OUT = ROOT / "public" / "hanja-audio"


def norm(t: str) -> str:
    return re.sub(r"[\s.,!?~·]", "", t)


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--model", default="small")
    args = ap.parse_args()

    import whisper

    model = whisper.load_model(args.model, device="cpu")
    manifest = json.loads((OUT / "manifest.json").read_text(encoding="utf-8"))
    rows, bad = [], []
    for text, name in manifest.items():
        r = model.transcribe(str(OUT / name), language="ko", fp16=False, temperature=0)
        heard = r["text"].strip()
        ok = norm(heard) == norm(text)
        rows.append({"text": text, "file": name, "heard": heard, "ok": ok})
        print(("OK  " if ok else "DIFF"), text, "→", heard)
        if not ok:
            bad.append(rows[-1])
    pathlib.Path(__file__).with_name("verify-report.json").write_text(
        json.dumps(rows, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"\n같음 {len(rows) - len(bad)} / {len(rows)}, 다르게 들림 {len(bad)}")


if __name__ == "__main__":
    main()
