"use client";

import { useState } from "react";
import { Button, Card, cn } from "./primitives";
import { SectionShell, SmallLabel, StoryCard, type PushToast } from "./StoryParts";
import { Icon } from "./icons";
import { motionTokens } from "@/lib/design-system/tokens";

const accordionItems = [
  {
    question: "When should a card lift?",
    answer:
      "Only on pointer hover for clickable cards and list rows. Static metric cards stay still, and nothing moves on its own. The lift is capped at 2px with a neutral shadow so dense financial tables never feel jumpy.",
  },
  {
    question: "How is reduced motion handled?",
    answer:
      "Every animation and transition inside the design system is disabled under prefers-reduced-motion: reduce. State still changes instantly, and no status, amount or error is communicated by motion alone.",
  },
  {
    question: "What deserves a toast?",
    answer:
      "Outcomes of a user action that have no natural inline home: copied links, approved batches, queued transactions. Field validation and blocking errors stay inline next to the control that caused them.",
  },
] as const;

function Accordion() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);
  return (
    <div className="divide-y divide-ds-line overflow-hidden rounded-[16px] border border-ds-line bg-ds-surface">
      {accordionItems.map((item, index) => {
        const open = openIndex === index;
        return (
          <div key={item.question}>
            <button
              type="button"
              aria-expanded={open}
              aria-controls={`ds-accordion-panel-${index}`}
              id={`ds-accordion-trigger-${index}`}
              onClick={() => setOpenIndex(open ? null : index)}
              className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors duration-150 hover:bg-ds-surface-soft focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-inset focus-visible:ring-ds-blue/20"
            >
              <span className="text-[13px] font-medium text-ds-ink">{item.question}</span>
              <span
                className={cn(
                  "grid h-6 w-6 shrink-0 place-items-center rounded-full bg-ds-surface-soft text-ds-muted transition-transform duration-300 ease-ds-out",
                  open && "rotate-180 bg-ds-blue-soft text-ds-blue",
                )}
              >
                <Icon name="chevron-down" size={14} />
              </span>
            </button>
            <div
              id={`ds-accordion-panel-${index}`}
              role="region"
              aria-labelledby={`ds-accordion-trigger-${index}`}
              className={cn(
                "grid transition-[grid-template-rows,opacity] duration-300 ease-ds-out",
                open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0",
              )}
            >
              <div className="overflow-hidden">
                <p className="m-0 px-4 pb-4 text-[12.5px] leading-relaxed text-ds-muted">{item.answer}</p>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function MotionSection({ pushToast }: { pushToast: PushToast }) {
  return (
    <SectionShell
      id="motion"
      index="11"
      eyebrow="Data & motion"
      title="Motion & feedback"
      description="Motion borrowed from beUI, dialled down for finance: sliding indicators, a 2px hover lift and crisp state changes. If an animation does not explain what changed, it does not ship."
    >
      <div className="space-y-4">
        <div className="grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
          <StoryCard
            title="Motion tokens"
            description="Five tokens cover every transition in the system."
            meta="5 tokens"
            stage="plain"
            stageClassName="p-0 sm:p-0"
          >
            <div className="divide-y divide-ds-line/70">
              {motionTokens.map((token) => (
                <div
                  key={token.name}
                  className="grid gap-1.5 px-5 py-3.5 sm:grid-cols-[108px_86px_minmax(0,1fr)] sm:items-baseline sm:gap-3 sm:px-6"
                >
                  <span className="text-[12.5px] font-[560] text-ds-ink">{token.name}</span>
                  <span className="font-ds-mono text-[11px] tabular-nums text-ds-blue">{token.value}</span>
                  <span className="text-[11.5px] leading-snug text-ds-muted">
                    <span className="font-ds-mono text-[10.5px] text-ds-faint">{token.easing}</span>
                    <span className="mx-1.5 text-ds-line-strong">·</span>
                    {token.use}
                  </span>
                </div>
              ))}
            </div>
          </StoryCard>

          <StoryCard
            title="Hover, press & focus"
            description="Three permitted micro-interactions. Click any tile to fire a toast."
            meta="Interactive"
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => pushToast({ tone: "success", title: "Card lifted", message: "2px translate, 200ms base curve." })}
                className="group rounded-[16px] border border-ds-line bg-ds-surface p-4 text-left shadow-ds-card transition-[transform,box-shadow,border-color] duration-200 ease-ds-out hover:-translate-y-0.5 hover:border-ds-line-strong hover:shadow-ds-raised focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ds-blue/20 active:scale-[0.985] motion-reduce:transform-none"
              >
                <span className="grid h-8 w-8 place-items-center rounded-[10px] bg-ds-blue-soft text-ds-blue transition-transform duration-200 group-hover:-translate-y-0.5 motion-reduce:transform-none">
                  <Icon name="arrow-up-right" size={16} />
                </span>
                <p className="m-0 mt-4 text-[13px] font-[560] text-ds-ink">Hover lift</p>
                <p className="m-0 mt-1 text-[11.5px] leading-relaxed text-ds-muted">
                  −2px Y, shadow steps from card to raised.
                </p>
              </button>

              <button
                type="button"
                onClick={() => pushToast({ tone: "info", title: "Pressed", message: "Scale 0.975 on pointer down." })}
                className="group rounded-[16px] border border-ds-line bg-ds-surface p-4 text-left shadow-ds-card transition-[transform,box-shadow,border-color] duration-200 ease-ds-out hover:-translate-y-0.5 hover:border-ds-line-strong hover:shadow-ds-raised focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ds-blue/20 active:scale-[0.975] motion-reduce:transform-none"
              >
                <span className="grid h-8 w-8 place-items-center rounded-[10px] bg-ds-violet-soft text-ds-violet">
                  <Icon name="play" size={16} />
                </span>
                <p className="m-0 mt-4 text-[13px] font-[560] text-ds-ink">Press scale</p>
                <p className="m-0 mt-1 text-[11.5px] leading-relaxed text-ds-muted">
                  0.975 scale confirms activation instantly.
                </p>
              </button>

              <div className="rounded-[16px] border border-ds-line bg-ds-surface p-4 sm:col-span-2">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <SmallLabel>Focus ring</SmallLabel>
                    <p className="m-0 mt-1 text-[12px] leading-relaxed text-ds-muted">
                      4px blue at 20% opacity with a 2px offset. Press Tab to inspect.
                    </p>
                  </div>
                  <Button
                    variant="secondary"
                    size="sm"
                    leadingIcon={<Icon name="search" size={14} />}
                    onClick={() => pushToast({ tone: "info", title: "Focused action", message: "Keyboard focus stays clearly visible." })}
                  >
                    Tab target
                  </Button>
                </div>
              </div>
            </div>
          </StoryCard>
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          <StoryCard
            title="Accordion — progressive disclosure"
            description="Height and chevron share one cubic-bezier curve. Collapsed panels are removed from view, not just faded."
            meta="Interactive"
          >
            <Accordion />
          </StoryCard>

          <StoryCard
            title="Toasts — action feedback"
            description="Trigger each tone. Toasts stack up to three, dismiss themselves after 3.6s and never take focus."
            meta="Live"
          >
            <div className="flex flex-wrap gap-2.5">
              <Button
                variant="secondary"
                size="sm"
                leadingIcon={<Icon name="check-circle" size={14} className="text-ds-green" />}
                onClick={() =>
                  pushToast({ tone: "success", title: "Batch approved", message: "3 rows cleared for Reflector FX pricing." })
                }
              >
                Success
              </Button>
              <Button
                variant="secondary"
                size="sm"
                leadingIcon={<Icon name="info" size={14} className="text-ds-blue" />}
                onClick={() =>
                  pushToast({ tone: "info", title: "Claim link copied", message: "Private credential is on your clipboard." })
                }
              >
                Info
              </Button>
              <Button
                variant="secondary"
                size="sm"
                leadingIcon={<Icon name="alert" size={14} className="text-ds-amber" />}
                onClick={() =>
                  pushToast({ tone: "warning", title: "FX quote aging", message: "Reflector quote is 4m old. Refresh before locking." })
                }
              >
                Warning
              </Button>
              <Button
                variant="secondary"
                size="sm"
                leadingIcon={<Icon name="alert" size={14} className="text-ds-red" />}
                onClick={() =>
                  pushToast({ tone: "error", title: "Treasury underfunded", message: "Short by 354.35 USDC before escrow lock." })
                }
              >
                Error
              </Button>
            </div>
            <div className="mt-4 grid gap-2 rounded-[16px] border border-ds-line bg-ds-surface p-4 text-[12px] leading-relaxed text-ds-muted">
              <p className="m-0 flex items-start gap-2">
                <span className="mt-0.5 text-ds-green">
                  <Icon name="check" size={14} />
                </span>
                Bottom-right on desktop, full-width above the safe area on mobile.
              </p>
              <p className="m-0 flex items-start gap-2">
                <span className="mt-0.5 text-ds-green">
                  <Icon name="check" size={14} />
                </span>
                Tone is carried by icon and tint, never by color alone.
              </p>
              <p className="m-0 flex items-start gap-2">
                <span className="mt-0.5 text-ds-green">
                  <Icon name="check" size={14} />
                </span>
                Every toast has a dismiss button with an accessible label.
              </p>
            </div>
          </StoryCard>
        </div>

        <Card padded={false} className="overflow-hidden">
          <div className="grid gap-0 lg:grid-cols-[1.05fr_0.95fr]">
            <div className="border-b border-ds-line/70 p-5 sm:p-6 lg:border-b-0 lg:border-r">
              <SmallLabel>Reduced-motion contract</SmallLabel>
              <p className="mb-0 mt-2 max-w-[440px] text-[12.5px] leading-relaxed text-ds-muted">
                The same media query that protects vestibular comfort also keeps this Storybook deterministic for
                visual regression tests.
              </p>
              <pre className="mb-0 mt-4 overflow-x-auto rounded-[14px] border border-ds-line bg-ds-surface-soft p-4 font-ds-mono text-[11px] leading-[1.7] text-ds-ink-soft">
                <code>{`@media (prefers-reduced-motion: reduce) {
  .ds *, .ds *::before, .ds *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
  }
}`}</code>
              </pre>
            </div>
            <div className="flex flex-col justify-center gap-3.5 p-5 sm:p-6">
              {[
                ["Easing", "cubic-bezier(0.22, 1, 0.36, 1) — quick departure, soft landing."],
                ["Distance", "10px rise on page enter; 2px lift on hover; never more than 12px."],
                ["Stagger", "Max three steps at 40ms so lists feel alive without delaying reading."],
                ["Loops", "Only dotted flow paths may loop, and they stop under reduced motion."],
              ].map(([label, copy]) => (
                <div key={label} className="grid grid-cols-[86px_minmax(0,1fr)] items-baseline gap-3">
                  <span className="font-ds-mono text-[10.5px] uppercase tracking-[0.06em] text-ds-faint">{label}</span>
                  <span className="text-[12.5px] leading-relaxed text-ds-ink-soft">{copy}</span>
                </div>
              ))}
            </div>
          </div>
        </Card>
      </div>
    </SectionShell>
  );
}
