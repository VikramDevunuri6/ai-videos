import { Composition } from "remotion";
import { Starter } from "./Starter";
import * as R01 from "./reels/01-stickman-then-vs-now/Reel";
import * as R02 from "./reels/02-glowing-stick-figures/Reel";
import * as R03 from "./reels/03-cartoon-comedy/Reel";
import * as R04 from "./reels/04-doodles-on-photos/Reel";
import * as R05 from "./reels/05-cinematic-3d-closeup/Reel";
import * as R06 from "./reels/06-lowpoly-city/Reel";
import * as R07 from "./reels/07-system-design/Reel";
import * as R08 from "./reels/08-blueprint-math/Reel";
import * as E01 from "./reels/e01-flat4b-milk/Reel";
import * as CAST from "./reels/cast-sheet/Reel";

export const FPS = 30;
export const WIDTH = 1080;
export const HEIGHT = 1920;

const reels = [
  ["R01", R01], ["R02", R02], ["R03", R03], ["R04", R04], ["R05", R05], ["R06", R06], ["R07", R07], ["R08", R08], ["E01", E01], ["Cast", CAST],
] as const;

export const RemotionRoot: React.FC = () => (
  <>
    {reels.map(([id, m]) => (
      <Composition key={id} id={id} component={m.Reel} durationInFrames={m.DURATION} fps={FPS} width={WIDTH} height={HEIGHT} />
    ))}
    <Composition id="Starter" component={Starter} durationInFrames={FPS * 5} fps={FPS} width={WIDTH} height={HEIGHT} />
  </>
);
