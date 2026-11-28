import React from "react";
import { linearTiming, TransitionSeries } from "@remotion/transitions";
import { fade } from "@remotion/transitions/fade";
import { slide } from "@remotion/transitions/slide";
import { InfoScene, PhotoScene } from "./Scene";

const T = 12; // 전환 길이(프레임)

export const NoljaVideo: React.FC = () => (
  <TransitionSeries>
    <TransitionSeries.Sequence name="훅" durationInFrames={120}>
      <PhotoScene
        photo="photos/p1.jpg"
        label="남양주 공공 키즈카페"
        title={"어른·아이 합쳐\n4천원에 2시간"}
        sub="이 가격 실화인가요?"
        zoomFrom={1.0}
        zoomTo={1.15}
      />
    </TransitionSeries.Sequence>
    <TransitionSeries.Transition presentation={fade()} timing={linearTiming({ durationInFrames: T })} />

    <TransitionSeries.Sequence name="육진대" durationInFrames={96}>
      <PhotoScene
        photo="photos/p2.jpg"
        label="이번 주말은"
        title={"육아에 진심인 아빠들\n'육진대' 출동"}
        panX={-40}
      />
    </TransitionSeries.Sequence>
    <TransitionSeries.Transition presentation={slide({ direction: "from-right" })} timing={linearTiming({ durationInFrames: T })} />

    <TransitionSeries.Sequence name="동화방" durationInFrames={105}>
      <PhotoScene
        photo="photos/p3.jpg"
        label="동화방"
        title={"드레스 입고\n동화 속 주인공"}
        objectPosition="58% 50%"
        boxTop
      />
    </TransitionSeries.Sequence>
    <TransitionSeries.Transition presentation={slide({ direction: "from-right" })} timing={linearTiming({ durationInFrames: T })} />

    <TransitionSeries.Sequence name="볼터치" durationInFrames={105}>
      <PhotoScene
        photo="photos/p4.jpg"
        label="볼터치"
        title={"공 던지면\n벽이 반응해요"}
        objectPosition="45% 50%"
        panX={30}
        boxTop
      />
    </TransitionSeries.Sequence>
    <TransitionSeries.Transition presentation={slide({ direction: "from-right" })} timing={linearTiming({ durationInFrames: T })} />

    <TransitionSeries.Sequence name="모션스캔" durationInFrames={105}>
      <PhotoScene
        photo="photos/p6.jpg"
        label="모션 스캔"
        title={"내가 그린 물고기가\n벽 바다에서 헤엄쳐요"}
        objectPosition="62% 50%"
        panX={-50}
        boxTop
      />
    </TransitionSeries.Sequence>
    <TransitionSeries.Transition presentation={slide({ direction: "from-right" })} timing={linearTiming({ durationInFrames: T })} />

    <TransitionSeries.Sequence name="영아유아존" durationInFrames={105}>
      <PhotoScene
        photo="photos/p7.jpg"
        label="영아존 · 유아존 따로"
        title={"동생도 언니오빠도\n부딪힐 걱정 없이"}
        objectPosition="35% 50%"
      />
    </TransitionSeries.Sequence>
    <TransitionSeries.Transition presentation={slide({ direction: "from-right" })} timing={linearTiming({ durationInFrames: T })} />

    <TransitionSeries.Sequence name="카페테리아" durationInFrames={105}>
      <PhotoScene
        photo="photos/p8.jpg"
        label="배고프면 안에서 해결"
        title={"카페테리아에서\n밥·음료까지"}
        objectPosition="12% 50%"
        zoomFrom={1.1}
        zoomTo={1.2}
      />
    </TransitionSeries.Sequence>
    <TransitionSeries.Transition presentation={fade()} timing={linearTiming({ durationInFrames: T })} />

    <TransitionSeries.Sequence name="정보" durationInFrames={165}>
      <InfoScene />
    </TransitionSeries.Sequence>
  </TransitionSeries>
);
