import { Composition, continueRender, delayRender, staticFile } from "remotion";
import { Master } from "./Master";
import { SubClock } from "./SubClock";
import { canvas } from "./theme";
import { FPS, SCENES, TOTAL_FRAMES } from "./timing";
import { HookScene } from "./scenes/HookScene";
import { EntryScene } from "./scenes/EntryScene";
import { IntakeScene } from "./scenes/IntakeScene";
import { TreasuryScene } from "./scenes/TreasuryScene";
import { PrivacyScene } from "./scenes/PrivacyScene";
import { ClaimScene } from "./scenes/ClaimScene";
import { WalletScene } from "./scenes/WalletScene";
import { OpsScene } from "./scenes/OpsScene";
import { CtaScene } from "./scenes/CtaScene";

// Load the product's real typeface (Saans variable) from public/fonts.
const fontHandle = delayRender("Loading Saans variable font");
if (typeof document !== "undefined" && typeof FontFace !== "undefined") {
  const saans = new FontFace(
    "Saans",
    `url(${staticFile("fonts/saans-variable.woff2")}) format("woff2")`,
    { weight: "100 900", style: "normal" },
  );
  saans
    .load()
    .then((loaded) => {
      document.fonts.add(loaded);
      continueRender(fontHandle);
    })
    .catch(() => continueRender(fontHandle));
} else {
  continueRender(fontHandle);
}

const MasterSub: React.FC<{ times: number[] | null }> = ({ times }) => (
  <SubClock times={times}>
    <Master sfx={false} music={false} />
  </SubClock>
);

const SCENE_COMPONENTS: readonly { id: string; component: React.FC; duration: number }[] = [
  { id: "Scene-Hook", component: HookScene, duration: SCENES.hook.duration },
  { id: "Scene-Entry", component: EntryScene, duration: SCENES.entry.duration },
  { id: "Scene-Intake", component: IntakeScene, duration: SCENES.intake.duration },
  { id: "Scene-Treasury", component: TreasuryScene, duration: SCENES.treasury.duration },
  { id: "Scene-Privacy", component: PrivacyScene, duration: SCENES.privacy.duration },
  { id: "Scene-Claim", component: ClaimScene, duration: SCENES.claim.duration },
  { id: "Scene-Wallet", component: WalletScene, duration: SCENES.wallet.duration },
  { id: "Scene-Ops", component: OpsScene, duration: SCENES.ops.duration },
  { id: "Scene-Cta", component: CtaScene, duration: SCENES.cta.duration },
];

export const RemotionRoot: React.FC = () => (
  <>
    <Composition
      id="Master"
      component={Master}
      defaultProps={{ sfx: true }}
      durationInFrames={TOTAL_FRAMES}
      fps={FPS}
      width={canvas.width}
      height={canvas.height}
    />
    <Composition
      id="Master-NoSfx"
      component={Master}
      defaultProps={{ sfx: false }}
      durationInFrames={TOTAL_FRAMES}
      fps={FPS}
      width={canvas.width}
      height={canvas.height}
    />
    <Composition
      id="Master-Sub"
      component={MasterSub}
      defaultProps={{ times: null as number[] | null }}
      calculateMetadata={({ props }) => ({
        durationInFrames: props.times ? Math.max(TOTAL_FRAMES + 1, props.times.length) : TOTAL_FRAMES,
      })}
      durationInFrames={TOTAL_FRAMES}
      fps={FPS}
      width={canvas.width}
      height={canvas.height}
    />
    {SCENE_COMPONENTS.map((scene) => (
      <Composition
        key={scene.id}
        id={scene.id}
        component={scene.component}
        durationInFrames={scene.duration}
        fps={FPS}
        width={canvas.width}
        height={canvas.height}
      />
    ))}
  </>
);
