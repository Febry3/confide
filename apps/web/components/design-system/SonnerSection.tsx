"use client";

import { Button } from "./primitives";
import { toast } from "./sonner";
import { SectionShell, SmallLabel, StoryCard } from "./StoryParts";
import { Icon } from "./icons";

const sonnerNotes = [
  "Promise lifecycle: loading, success and error swap inside a single toast.",
  "Action and cancel buttons reuse the primary and secondary button language.",
  "Swipe to dismiss on touch, a stack limit of three and a 4.2s auto-dismiss.",
  "Unstyled Sonner base skinned with Saans, trust tokens and Hugeicons.",
] as const;

export function SonnerSection() {
  function firePromiseToast() {
    const funding = new Promise<{ reference: string }>((resolve) => {
      window.setTimeout(() => resolve({ reference: "#8f2a…c19e" }), 1800);
    });

    toast.promise(funding, {
      loading: "Funding escrow on Stellar Testnet…",
      success: (data) => `Escrow funded ${data.reference}`,
      error: "Escrow funding failed",
      description: "Fystack MPC transfer to Trustless Work.",
    });
  }

  function fireActionToast() {
    toast("Invite a reviewer?", {
      description: "Loop in finance for a second look.",
      action: {
        label: "Send",
        onClick: () => {
          toast.success("Review invite sent", { description: "Finance has been notified." });
        },
      },
      cancel: {
        label: "Dismiss",
        onClick: () => toast.dismiss(),
      },
    });
  }

  return (
    <SectionShell
      id="sonner"
      index="13"
      eyebrow="Components"
      title="Sonner toasts"
      description="Toast recipes built on Sonner: success, info, warning, error, action and promise states. The unstyled Sonner base is skinned with Saans, Hugeicons and the trust palette so every toast matches the system."
    >
      <StoryCard
        title="Sonner recipes"
        description="Trigger each state. Toasts stack at the top right, can be swiped away and dismiss themselves after 4.2 seconds."
        meta="Live · sonner"
      >
        <div className="grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
          <div className="rounded-[12px] border border-ds-line bg-ds-surface p-5">
            <SmallLabel>Recipes</SmallLabel>
            <div className="mt-4 flex flex-wrap gap-2.5">
              <Button
                variant="secondary"
                size="sm"
                leadingIcon={<Icon name="check-circle" size={14} className="text-ds-green" />}
                onClick={() =>
                  toast.success("Batch approved", { description: "3 rows cleared for Reflector FX pricing." })
                }
              >
                Success toast
              </Button>
              <Button
                variant="secondary"
                size="sm"
                leadingIcon={<Icon name="info" size={14} className="text-ds-blue" />}
                onClick={() =>
                  toast.info("Claim link copied", { description: "Private credential is on your clipboard." })
                }
              >
                Info toast
              </Button>
              <Button
                variant="secondary"
                size="sm"
                leadingIcon={<Icon name="alert" size={14} className="text-ds-amber" />}
                onClick={() =>
                  toast.warning("FX quote aging", {
                    description: "Reflector quote is 4m old. Refresh before locking.",
                  })
                }
              >
                Warning toast
              </Button>
              <Button
                variant="secondary"
                size="sm"
                leadingIcon={<Icon name="alert" size={14} className="text-ds-red" />}
                onClick={() =>
                  toast.error("Treasury underfunded", {
                    description: "Short by 354.35 USDC before escrow lock.",
                  })
                }
              >
                Error toast
              </Button>
              <Button
                variant="primary"
                size="sm"
                leadingIcon={<Icon name="send" size={14} />}
                onClick={fireActionToast}
              >
                Action toast
              </Button>
              <Button
                variant="primary"
                size="sm"
                leadingIcon={<Icon name="refresh" size={14} />}
                onClick={firePromiseToast}
              >
                Promise toast
              </Button>
              <Button variant="ghost" size="sm" onClick={() => toast.dismiss()}>
                Dismiss all
              </Button>
            </div>
            <p className="mb-0 mt-5 border-t border-ds-line/70 pt-4 text-[12.5px] leading-relaxed text-ds-muted">
              Sonner handles queueing, swipe gestures and promise updates. The wrapper only supplies the design system
              skin, Hugeicons and a three-toast stack limit.
            </p>
          </div>

          <div className="rounded-[12px] border border-ds-line bg-ds-surface p-5">
            <SmallLabel>Mapped to the system</SmallLabel>
            <div className="mt-4 space-y-3">
              {sonnerNotes.map((note) => (
                <div key={note} className="flex items-start gap-2.5">
                  <span className="mt-0.5 shrink-0 text-ds-blue">
                    <Icon name="check-circle" size={15} />
                  </span>
                  <p className="m-0 text-[12.5px] leading-relaxed text-ds-ink-soft">{note}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </StoryCard>
    </SectionShell>
  );
}
