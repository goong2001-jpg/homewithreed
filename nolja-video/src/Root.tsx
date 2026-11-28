import { Composition } from "remotion";
import { NoljaVideo } from "./NoljaVideo";

// 장면 합계 906프레임 - 전환 7개 x 12프레임 = 822프레임 (약 27초)
export const RemotionRoot: React.FC = () => {
  return (
    <Composition
      id="NoljaReel"
      component={NoljaVideo}
      durationInFrames={822}
      fps={30}
      width={1080}
      height={1920}
    />
  );
};
