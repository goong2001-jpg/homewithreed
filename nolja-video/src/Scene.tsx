import React from "react";
import {
  AbsoluteFill,
  Img,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { loadFont } from "@remotion/fonts";

// 폰트는 public/fonts 에 들어 있는 파일을 쓴다 (네트워크 없이도 렌더링되도록)
const jua = "Jua";
const pen = "NanumPenScript";
loadFont({ family: jua, url: staticFile("fonts/Jua-Regular.ttf") });
loadFont({ family: pen, url: staticFile("fonts/NanumPenScript-Regular.ttf") });

// 리드아빠 톤: 색연필 느낌의 따뜻한 크림·주황·갈색
export const C = {
  paper: "#FFF6E6",
  ink: "#4A3728",
  orange: "#E8823A",
  green: "#7FA65A",
};

// 색연필로 그은 듯한 밑줄 (그려지는 애니메이션)
const Scribble: React.FC<{ progress: number; color: string; width: number }> = ({
  progress,
  color,
  width,
}) => {
  const len = width * 1.15;
  return (
    <svg width={width} height={28} style={{ display: "block", marginTop: -6 }}>
      <path
        d={`M6 18 Q ${width * 0.25} 6 ${width * 0.5} 16 T ${width - 6} 12`}
        stroke={color}
        strokeWidth={9}
        strokeLinecap="round"
        fill="none"
        opacity={0.85}
        strokeDasharray={len}
        strokeDashoffset={len * (1 - progress)}
      />
    </svg>
  );
};

export type SceneProps = {
  photo: string;
  label?: string;
  title: string;
  sub?: string;
  objectPosition?: string;
  zoomFrom?: number;
  zoomTo?: number;
  panX?: number;
  boxTop?: boolean;
};

export const PhotoScene: React.FC<SceneProps> = ({
  photo,
  label,
  title,
  sub,
  objectPosition = "50% 50%",
  zoomFrom = 1.05,
  zoomTo = 1.18,
  panX = 0,
  boxTop = false,
}) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  // 켄 번스: 천천히 확대 + 살짝 이동
  const t = frame / durationInFrames;
  const scale = interpolate(t, [0, 1], [zoomFrom, zoomTo]);
  const tx = interpolate(t, [0, 1], [0, panX]);

  const pop = spring({ frame: frame - 6, fps, config: { damping: 14 } });
  const line = interpolate(frame, [14, 34], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const subIn = interpolate(frame, [22, 36], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill style={{ backgroundColor: C.ink }}>
      <AbsoluteFill style={{ transform: `scale(${scale}) translateX(${tx}px)` }}>
        <Img
          src={staticFile(photo)}
          style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition }}
        />
      </AbsoluteFill>
      {/* 글자가 잘 읽히도록 아래(또는 위)쪽만 은은하게 어둡게 */}
      <AbsoluteFill
        style={{
          background: boxTop
            ? "linear-gradient(180deg, rgba(40,28,18,0.55) 0%, rgba(40,28,18,0) 45%)"
            : "linear-gradient(0deg, rgba(40,28,18,0.6) 0%, rgba(40,28,18,0) 50%)",
        }}
      />
      <AbsoluteFill
        style={{
          justifyContent: boxTop ? "flex-start" : "flex-end",
          padding: boxTop ? "170px 80px 0" : "0 80px 230px",
        }}
      >
        <div
          style={{
            alignSelf: "flex-start",
            backgroundColor: C.paper,
            borderRadius: 22,
            padding: "34px 44px 30px",
            boxShadow: "0 10px 30px rgba(0,0,0,0.25)",
            transform: `rotate(-1.5deg) translateY(${(1 - pop) * 60}px)`,
            opacity: pop,
            maxWidth: 920,
          }}
        >
          {label ? (
            <div style={{ fontFamily: pen, fontSize: 56, color: C.orange, lineHeight: 1 }}>
              {label}
            </div>
          ) : null}
          <div
            style={{
              fontFamily: jua,
              fontSize: 84,
              color: C.ink,
              lineHeight: 1.2,
              whiteSpace: "pre-line",
              marginTop: label ? 8 : 0,
            }}
          >
            {title}
          </div>
          <Scribble progress={line} color={C.orange} width={420} />
          {sub ? (
            <div
              style={{
                fontFamily: jua,
                fontSize: 46,
                color: C.ink,
                opacity: subIn * 0.85,
                marginTop: 10,
                whiteSpace: "pre-line",
              }}
            >
              {sub}
            </div>
          ) : null}
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

// 마지막 정보 카드
export const InfoScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const rows: [string, string][] = [
    ["어디", "남양주 화도체육문화센터 안"],
    ["시간", "10:00 – 12:00 (2시간)"],
    ["입장료", "4천원 (어른·아이 포함)"],
    ["구역", "영아존 · 유아존 따로"],
    ["먹거리", "카페테리아 식사·음료"],
  ];
  const head = spring({ frame, fps, config: { damping: 14 } });
  const cta = interpolate(frame, [70, 90], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill>
      <Img
        src={staticFile("photos/p3.jpg")}
        style={{ width: "100%", height: "100%", objectFit: "cover", filter: "blur(18px)", transform: "scale(1.15)" }}
      />
      <AbsoluteFill style={{ backgroundColor: "rgba(255,246,230,0.82)" }} />
      <AbsoluteFill style={{ padding: "200px 90px", justifyContent: "center" }}>
        <div style={{ fontFamily: pen, fontSize: 64, color: C.orange, opacity: head }}>
          저장해두고 주말에 꺼내보세요
        </div>
        <div
          style={{
            fontFamily: jua,
            fontSize: 110,
            color: C.ink,
            transform: `translateY(${(1 - head) * 40}px)`,
            opacity: head,
          }}
        >
          남양주 놀자람
        </div>
        <Scribble progress={interpolate(frame, [10, 30], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })} color={C.green} width={560} />
        <div style={{ marginTop: 50 }}>
          {rows.map(([k, v], i) => {
            const p = spring({ frame: frame - 18 - i * 7, fps, config: { damping: 16 } });
            return (
              <div
                key={k}
                style={{
                  display: "flex",
                  gap: 28,
                  alignItems: "baseline",
                  marginBottom: 30,
                  opacity: p,
                  transform: `translateX(${(1 - p) * 50}px)`,
                }}
              >
                <div style={{ fontFamily: jua, fontSize: 44, color: C.orange, width: 150, flexShrink: 0 }}>{k}</div>
                <div style={{ fontFamily: jua, fontSize: 52, color: C.ink }}>{v}</div>
              </div>
            );
          })}
        </div>
        <div style={{ fontFamily: jua, fontSize: 48, color: C.ink, marginTop: 50, opacity: cta }}>
          궁금한 건 DM 주세요 · 리드아빠
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
