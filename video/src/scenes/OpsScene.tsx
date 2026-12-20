import React from "react";
import { AbsoluteFill, Sequence, interpolate, useCurrentFrame } from "remotion";
import { Callout, Kicker, Recording, ScreenFrame } from "../components/Kit";
import { easings } from "../easings";
import { colors, fonts } from "../theme";

const SLIDE = 180;

const SLIDES = [
  {
    video: "recordings/ops-payees.mp4",
    index: "01",
    kicker: "Payee Directory",
    title: "Saved payees. KYC status. One-click payroll.",
    body: "Contractors and vendors stay organized — start a run from the roster.",
  },
  {
    video: "recordings/ops-approvals.mp4",
    index: "02",
    kicker: "Maker / Checker Approvals",
    title: "Every approval enforced by role.",
    body: "Finance admin drafts. MPC approver reviews and locks. Separation of duties on every action.",
  },
  {
    video: "recordings/ops-schedules.mp4",
    index: "03",
    kicker: "Recurring Schedules",
    title: "Monthly and biweekly payroll runs automate themselves.",
    body: "Drafts are generated on schedule and stop at the approval queue — never auto-approved.",
  },
  {
    video: "recordings/ops-analytics.mp4",
    index: "04",
    kicker: "Analytics & Reports",
    title: "Spend, claim rates, and audit-ready exports.",
    body: "Exact integer USDC totals by currency — CSV and print-ready PDF reports.",
  },
] as const;

export const OPS = {
  slideFrames: SLIDES.map((_, i) => i * SLIDE),
};

export const SCENE_CUES = {
  slides: OPS.slideFrames,
  transitions: [SLIDE, SLIDE * 2, SLIDE * 3],
};

export const OpsScene: React.FC = () => {
  const frame = useCurrentFrame();

  return (
    <ScreenFrame>
      {SLIDES.map((slide, i) => {
        const start = i * SLIDE;
        const end = start + SLIDE;
        if (frame < start - 10 || frame > end + 10) return null;
        const enter = interpolate(frame, [start - 10, start + 6], [0, 1], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
          easing: easings.violentPush,
        });
        const exit = interpolate(frame, [end - 10, end + 6], [0, 1], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
          easing: easings.violentPush,
        });
        const offset = (1 - enter) * 100 - exit * 100;
        return (
          <AbsoluteFill
            key={slide.video}
            style={{
              transform: `translateX(${offset}%)`,
              boxShadow: "0 0 80px rgba(7,8,10,0.25)",
            }}
          >
            <Sequence from={start - 10} durationInFrames={SLIDE + 20}>
              <Recording src={slide.video} />
            </Sequence>
            <div style={{ position: "absolute", left: 96, top: 96, display: "flex", alignItems: "center", gap: 18 }}>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 12,
                  padding: "12px 18px",
                  borderRadius: 999,
                  background: "rgba(255,255,255,0.95)",
                  border: `1px solid ${colors.border}`,
                  boxShadow: "0 14px 34px rgba(15,28,46,0.12)",
                  fontFamily: fonts.ui,
                  fontSize: 22,
                  fontWeight: 620,
                  color: colors.ink,
                }}
              >
                <span style={{ color: colors.accent }}>{slide.index}</span>
                {slide.kicker}
              </div>
              <div style={{ fontFamily: fonts.ui, fontSize: 19, fontWeight: 560, color: colors.inkMuted }}>
                Payroll OS · {slide.index} / 04
              </div>
            </div>
            <Callout
              startFrame={start - 4}
              endFrame={end - 10}
              eyebrow={`Beyond one batch · ${slide.index} / 04`}
              title={slide.title}
              body={slide.body}
              x={96}
              y={782}
              width={800}
              accent={colors.accent}
            />
          </AbsoluteFill>
        );
      })}
      <div style={{ position: "absolute", right: 96, top: 96, opacity: 0.9 }}>
        <Kicker>Confide payroll OS</Kicker>
      </div>
    </ScreenFrame>
  );
};
