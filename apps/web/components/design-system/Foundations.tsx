"use client";

import { Card } from "./primitives";
import { SectionShell, SmallLabel, StoryCard } from "./StoryParts";
import {
  colorGroups,
  elevationScale,
  radiusScale,
  spacingScale,
  typeScale,
  type ColorToken,
} from "@/lib/design-system/tokens";
import { Icon } from "./icons";

function ColorSwatch({ token }: { token: ColorToken }) {
  return (
    <div className="min-w-0 bg-ds-surface p-4">
      <div
        className="h-16 w-full rounded-[10px] border border-black/[0.06] shadow-[inset_0_1px_0_rgba(255,255,255,0.35)]"
        style={{ backgroundColor: token.hex }}
      />
      <div className="mt-3 flex items-baseline justify-between gap-2">
        <span className="truncate text-[13px] font-[560] tracking-[-0.015em] text-ds-ink">{token.name}</span>
        <span className="shrink-0 text-[11px] tabular-nums text-ds-muted">{token.hex}</span>
      </div>
      <p className="mb-0 mt-1 text-[11.5px] leading-snug text-ds-muted">{token.note}</p>
      <code className="mt-2 block truncate text-[11px] text-ds-faint">{token.token}</code>
    </div>
  );
}

export function Foundations() {
  return (
    <>
      <SectionShell
        id="color"
        index="02"
        eyebrow="Foundations"
        title="Color"
        description="A cool mist canvas with deep navy ink feels institutional and calm, the visual language of custody and auditability. Cobalt marks action, teal highlights data, green confirms verification, amber asks for review and red blocks progress."
      >
        <div className="space-y-4">
          {colorGroups.map((group) => (
            <Card key={group.title} padded={false} className="overflow-hidden">
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-ds-line/70 px-5 py-4 sm:px-6">
                <div>
                  <h3 className="m-0 text-[14px] font-[560] tracking-[-0.015em] text-ds-ink">{group.title}</h3>
                  <p className="mb-0 mt-0.5 text-[12.5px] text-ds-muted">{group.caption}</p>
                </div>
                <span className="text-[11px] font-medium text-ds-muted">
                  {group.tokens.length} tokens
                </span>
              </div>
              <div className="grid grid-cols-2 gap-px bg-ds-line/70 lg:grid-cols-3 xl:grid-cols-4">
                {group.tokens.map((token) => (
                  <ColorSwatch key={token.token} token={token} />
                ))}
              </div>
            </Card>
          ))}
          <div className="flex items-start gap-2.5 rounded-[12px] border border-ds-line bg-ds-surface-soft px-4 py-3.5 text-[12.5px] leading-relaxed text-ds-muted">
            <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-ds-blue-soft text-ds-blue">
              <Icon name="info" size={14} />
            </span>
            <p className="m-0">
              <strong className="font-medium text-ds-ink">Trust guardrail.</strong> Cool surfaces, navy ink and
              restrained saturation keep financial data calm and authoritative. Body copy stays in Ink or Muted on
              Surface. Semantic labels always pair their ink token with the matching soft tint, never colored text
              directly on Canvas.
            </p>
          </div>
        </div>
      </SectionShell>

      <SectionShell
        id="typography"
        index="03"
        eyebrow="Foundations"
        title="Typography"
        description="Saans, the variable typeface from Mobbin, carries the entire system from editorial display lines to dense payroll tables. One family for every role, no monospace, and no all-caps transforms."
      >
        <div className="space-y-4">
          <StoryCard
            title="Type scale"
            description="Eight roles cover every screen in the product. Display is reserved for the first statement on a page."
            meta="8 roles"
            stage="plain"
            stageClassName="p-0 sm:p-0"
          >
            <div className="divide-y divide-ds-line/70">
              {typeScale.map((specimen) => (
                <div
                  key={specimen.name}
                  className="grid gap-2 px-5 py-5 sm:px-6 lg:grid-cols-[180px_minmax(0,1fr)] lg:items-baseline lg:gap-8"
                >
                  <div>
                    <div className="text-[12.5px] font-[560] text-ds-ink">{specimen.name}</div>
                    <div className="mt-0.5 text-[11px] text-ds-faint">{specimen.meta}</div>
                  </div>
                  <p className={`m-0 min-w-0 break-words text-ds-ink ${specimen.className}`}>{specimen.sample}</p>
                </div>
              ))}
            </div>
          </StoryCard>

          <div className="grid gap-4 md:grid-cols-2">
            <Card className="flex flex-col justify-between gap-4">
              <div>
                <SmallLabel>The typeface</SmallLabel>
                <p className="mb-0 mt-2 font-ds-sans text-[24px] font-[560] leading-tight tracking-[-0.03em] text-ds-ink">
                  Saans
                </p>
                <p className="mb-0 mt-1 text-[12.5px] leading-relaxed text-ds-muted">
                  One variable family (weights 100-900) for display, headings, body, labels, amounts and snippets.
                  Sourced from Mobbin&apos;s own interface.
                </p>
              </div>
              <code className="block rounded-[10px] border border-ds-line bg-ds-surface-soft px-3 py-2.5 text-[11px] leading-relaxed text-ds-muted">
                --font-ds-sans: &quot;Saans&quot;, ui-sans-serif, system-ui;
              </code>
            </Card>
            <Card className="flex flex-col justify-between gap-4">
              <div>
                <SmallLabel>Numerals &amp; data</SmallLabel>
                <p className="mb-0 mt-2 text-[22px] font-medium leading-tight tracking-[-0.02em] tabular-nums text-ds-ink">
                  $48,250.00 · 1ab6…a719
                </p>
                <p className="mb-0 mt-1 text-[12.5px] leading-relaxed text-ds-muted">
                  Amounts, references and proof hashes stay in Saans with tabular numerals so columns align and
                  figures never jitter. Normal sentence case everywhere, never forced uppercase.
                </p>
              </div>
              <code className="block rounded-[10px] border border-ds-line bg-ds-surface-soft px-3 py-2.5 text-[11px] leading-relaxed text-ds-muted">
                font-variant-numeric: tabular-nums;
              </code>
            </Card>
          </div>
        </div>
      </SectionShell>

      <SectionShell
        id="spacing"
        index="04"
        eyebrow="Foundations"
        title="Spacing & radius"
        description="A 4px base grid keeps rhythm predictable. Radii stay restrained as surfaces scale up: 10px controls, 12px nested panels, 16px cards and 20px app frames."
      >
        <div className="grid gap-4 lg:grid-cols-2">
          <StoryCard
            title="Spacing scale"
            description="Card padding sits at 24px; stacks use 16-24px; page sections breathe at 48-64px."
            meta="4px base"
            stage="plain"
            stageClassName="px-5 py-5 sm:px-6"
          >
            <div className="space-y-3.5">
              {spacingScale.map((step) => (
                <div key={step.token} className="flex items-center gap-4">
                  <span className="w-[68px] shrink-0 text-[11px] text-ds-muted">{step.token}</span>
                  <span className="flex h-6 min-w-0 flex-1 items-center">
                    <span
                      className="block h-2.5 rounded-full bg-ds-blue"
                      style={{ width: `${Math.max(step.px, 4)}px` }}
                    />
                  </span>
                  <span className="w-9 shrink-0 text-right text-[11px] tabular-nums text-ds-faint">
                    {step.px}px
                  </span>
                </div>
              ))}
            </div>
          </StoryCard>

          <StoryCard
            title="Radius scale"
            description="Outer containers are always softer than the controls nested inside them."
            meta="6 steps"
            stage="plain"
            stageClassName="px-5 py-5 sm:px-6"
          >
            <div className="grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-3">
              {radiusScale.map((radius) => (
                <div key={radius.token} className="min-w-0">
                  <div
                    className="mb-2.5 flex h-[64px] items-center justify-center border border-ds-line-strong/80 bg-ds-surface-soft text-[11px] font-medium tabular-nums text-ds-muted shadow-[inset_0_1px_0_rgba(255,255,255,0.8)]"
                    style={{ borderRadius: radius.value }}
                  >
                    {radius.value}
                  </div>
                  <div className="truncate text-[12px] font-[560] text-ds-ink">{radius.token}</div>
                  <div className="mt-0.5 text-[11px] leading-snug text-ds-muted">{radius.note}</div>
                </div>
              ))}
            </div>
          </StoryCard>
        </div>
      </SectionShell>

      <SectionShell
        id="elevation"
        index="05"
        eyebrow="Foundations"
        title="Elevation"
        description="Surfaces separate first with hairline borders and tonal steps, then with a soft blue-slate shadow. Never a colored glow."
      >
        <div className="grid gap-5 pb-2 md:grid-cols-3">
          {elevationScale.map((item) => (
            <div
              key={item.token}
              className={`rounded-[16px] border border-ds-line bg-ds-surface p-5 ${item.className}`}
            >
              <div className="flex items-center justify-between gap-3">
                <span className="text-[14px] font-[560] tracking-[-0.015em] text-ds-ink">{item.label}</span>
                <span className="grid h-7 w-7 place-items-center rounded-[7px] bg-ds-surface-soft text-ds-muted">
                  <Icon name="layers" size={14} />
                </span>
              </div>
              <p className="mb-0 mt-2 text-[12.5px] leading-relaxed text-ds-muted">{item.note}</p>
              <code className="mt-4 block rounded-[8px] border border-ds-line bg-ds-surface-soft px-2.5 py-1.5 text-[11px] text-ds-faint">
                {item.token}
              </code>
            </div>
          ))}
        </div>
      </SectionShell>
    </>
  );
}
