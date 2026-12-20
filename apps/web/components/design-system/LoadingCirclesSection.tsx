"use client";

import { Button, Card, Spinner, type SpinnerSize, type SpinnerTone } from "./primitives";
import { SectionShell, SmallLabel, StoryCard } from "./StoryParts";
import { Icon } from "./icons";

const sizes: ReadonlyArray<{ size: SpinnerSize; label: string }> = [
  { size: "xs", label: "xs · 14px" },
  { size: "sm", label: "sm · 16px" },
  { size: "md", label: "md · 20px" },
  { size: "lg", label: "lg · 28px" },
  { size: "xl", label: "xl · 36px" },
];

const tones: ReadonlyArray<{
  tone: SpinnerTone;
  label: string;
  tileClass: string;
  labelClass: string;
  spinnerLabel: string;
}> = [
  { tone: "ink", label: "Ink", tileClass: "bg-ds-surface", labelClass: "text-ds-muted", spinnerLabel: "Loading with ink spinner" },
  { tone: "blue", label: "Blue", tileClass: "bg-ds-blue-soft", labelClass: "text-ds-blue", spinnerLabel: "Loading with blue spinner" },
  { tone: "teal", label: "Teal", tileClass: "bg-ds-teal-soft", labelClass: "text-ds-teal-ink", spinnerLabel: "Loading with teal spinner" },
  { tone: "muted", label: "Muted", tileClass: "bg-ds-surface-muted", labelClass: "text-ds-muted", spinnerLabel: "Loading with muted spinner" },
  { tone: "white", label: "White", tileClass: "bg-ds-ink", labelClass: "text-white/75", spinnerLabel: "Loading with white spinner" },
];

const loadingRules = [
  {
    title: "Short waits",
    copy: "Use a loading circle for actions and panels that resolve in seconds. Use skeletons for content layout and a progress bar when completion is measurable.",
  },
  {
    title: "Name the wait",
    copy: "Every spinner carries a screen-reader label and sits next to the action it blocks, such as a button label or a short status line.",
  },
  {
    title: "Reduced motion",
    copy: "Spin animation follows the shared reduced-motion rule and stops when the user asks for less movement.",
  },
] as const;

export function LoadingCirclesSection() {
  return (
    <SectionShell
      id="loading"
      index="11"
      eyebrow="Components"
      title="Loading circles"
      description="Circular spinners cover short waits inside buttons, cards and overlays. They stay in the Hugeicons family, inherit the trust palette and share one accessible status pattern."
    >
      <div className="space-y-4">
        <StoryCard
          title="Sizes & tones"
          description="Five sizes from 14px to 36px and five tones mapped to the trust palette. The icon rotates with a linear spin."
        >
          <div className="grid gap-4 lg:grid-cols-[1.05fr_0.95fr]">
            <div className="rounded-[12px] border border-ds-line bg-ds-surface p-5">
              <SmallLabel>Sizes</SmallLabel>
              <div className="mt-5 flex flex-wrap items-end justify-between gap-x-6 gap-y-5">
                {sizes.map((item) => (
                  <div key={item.size} className="flex flex-col items-center gap-3">
                    <span className="grid h-12 place-items-center">
                      <Spinner size={item.size} tone="ink" label={`Loading preview at ${item.label}`} />
                    </span>
                    <span className="text-[11.5px] tabular-nums text-ds-muted">{item.label}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-[12px] border border-ds-line bg-ds-surface p-5">
              <SmallLabel>Tones</SmallLabel>
              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5 lg:grid-cols-3 xl:grid-cols-5">
                {tones.map((item) => (
                  <div
                    key={item.tone}
                    className={`flex min-h-[86px] flex-col items-center justify-center gap-2.5 rounded-[10px] border border-ds-line/80 px-3 py-4 ${item.tileClass}`}
                  >
                    <Spinner size="md" tone={item.tone} label={item.spinnerLabel} />
                    <span className={`text-[11.5px] font-medium ${item.labelClass}`}>{item.label}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </StoryCard>

        <StoryCard
          title="In context"
          description="Buttons, centered panel states and translucent overlays all reuse the same Spinner primitive."
        >
          <div className="grid gap-4 md:grid-cols-3">
            <div className="rounded-[12px] border border-ds-line bg-ds-surface p-5">
              <SmallLabel>Button loading</SmallLabel>
              <div className="mt-4 flex flex-col items-start gap-2.5">
                <Button variant="accent" loading leadingIcon={<Icon name="shield" size={16} />}>
                  Generating proof…
                </Button>
                <Button variant="primary" size="sm" loading>
                  Locking escrow…
                </Button>
                <Button variant="secondary" iconOnly loading aria-label="Loading batches" />
              </div>
              <p className="mb-0 mt-4 text-[12px] leading-relaxed text-ds-muted">
                Loading buttons disable presses, keep their width and expose aria-busy.
              </p>
            </div>

            <div className="flex min-h-[190px] flex-col items-center justify-center rounded-[12px] border border-ds-line bg-ds-surface p-5 text-center">
              <Spinner size="lg" tone="blue" label="Loading batches" />
              <p className="mb-0 mt-3.5 text-[13.5px] font-[560] text-ds-ink">Loading batches</p>
              <p className="mb-0 mt-1 max-w-[220px] text-[12.5px] leading-relaxed text-ds-muted">
                Fetching escrow status from Stellar Testnet.
              </p>
            </div>

            <div className="relative min-h-[190px] overflow-hidden rounded-[12px] border border-ds-line bg-ds-surface p-5">
              <div aria-hidden="true" className="space-y-3 opacity-70">
                {[0, 1, 2, 3].map((row) => (
                  <div key={row} className="flex items-center gap-3">
                    <span className="h-8 w-8 shrink-0 rounded-full bg-ds-surface-muted" />
                    <div className="flex-1 space-y-1.5">
                      <span className={`block h-2.5 rounded-full bg-ds-surface-muted ${row % 2 === 0 ? "w-2/3" : "w-1/2"}`} />
                      <span className="block h-2 w-1/3 rounded-full bg-ds-surface-muted" />
                    </div>
                  </div>
                ))}
              </div>
              <div className="absolute inset-0 flex items-center justify-center bg-ds-surface/65 backdrop-blur-[2px]">
                <span className="flex items-center gap-2.5 rounded-[10px] border border-ds-line bg-ds-surface px-3.5 py-2.5 shadow-ds-card">
                  <Spinner size="sm" tone="blue" label="Syncing claims" />
                  <span className="text-[12.5px] font-medium text-ds-ink">Syncing claims</span>
                </span>
              </div>
            </div>
          </div>
        </StoryCard>

        <div className="grid gap-4 md:grid-cols-3">
          {loadingRules.map((rule, index) => (
            <Card key={rule.title} className="p-4 sm:p-5">
              <div className="flex items-center justify-between gap-3">
                <span className="grid h-8 w-8 place-items-center rounded-[8px] bg-ds-blue-soft text-ds-blue">
                  <Icon name="refresh" size={16} />
                </span>
                <span className="text-[11px] font-medium tabular-nums text-ds-faint">
                  {String(index + 1).padStart(2, "0")}
                </span>
              </div>
              <h3 className="mb-0 mt-3.5 text-[14px] font-[560] tracking-[-0.015em] text-ds-ink">{rule.title}</h3>
              <p className="mb-0 mt-1.5 text-[12.5px] leading-relaxed text-ds-muted">{rule.copy}</p>
            </Card>
          ))}
        </div>
      </div>
    </SectionShell>
  );
}
