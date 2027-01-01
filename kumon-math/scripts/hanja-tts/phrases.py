"""src/hanja/hanja.ts 에서 읽어 줄 한국어 문장을 뽑는다.

- 30자 훈음: `${hun} ${eum}` (예: "흙 토", "여섯 륙")
- 활용 단어 읽기: words[].reading (예: "토목", "유월")
- 소리 테스트 문장 (src/hanja/VoiceHelp.tsx)
같은 글자열은 한 번만. 빠진 것이 없는지는 src/hanja/audio.test.ts 가 실제 데이터로 다시 확인한다.
"""
import pathlib
import re

ROOT = pathlib.Path(__file__).resolve().parents[2]
HANJA_TS = ROOT / "src" / "hanja" / "hanja.ts"

EXTRA = ["흙 토, 나무 목"]  # VoiceHelp 의 "한국어 듣기" 버튼


def phrases() -> list[str]:
    src = HANJA_TS.read_text(encoding="utf-8")
    hun_eum = [f"{h} {e}" for h, e in re.findall(r"hun: '([^']+)', eum: '([^']+)'", src)]
    readings = re.findall(r"W\('[^']*', '([^']+)'", src)
    if len(hun_eum) != 30:
        raise SystemExit(f"훈음이 30개가 아닙니다: {len(hun_eum)}")
    out: list[str] = []
    for p in hun_eum + readings + EXTRA:
        if p not in out:
            out.append(p)
    return out


if __name__ == "__main__":
    for p in phrases():
        print(p)
