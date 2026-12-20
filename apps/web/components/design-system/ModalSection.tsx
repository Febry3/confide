"use client";

import { useCallback, useState } from "react";
import { Button, Card } from "./primitives";
import { Modal } from "./modal";
import { SectionShell, StoryCard, type PushToast } from "./StoryParts";
import { Icon } from "./icons";

const batchSummary = [
  ["Batch", "#8f2a…c19e"],
  ["Total", "$36,435.00"],
  ["Recipients", "3 contractors"],
  ["Network", "Stellar Testnet"],
] as const;

const modalRules = [
  {
    title: "Trap focus",
    copy: "Tab and Shift+Tab stay inside the dialog, and focus lands on the panel before moving to the first control.",
  },
  {
    title: "Escape and backdrop",
    copy: "Both close the dialog, restore body scroll and return focus to the trigger that opened it.",
  },
  {
    title: "One decision",
    copy: "Use a modal for a consequential confirm or a short form. Keep secondary explanations in the body, not in extra dialogs.",
  },
] as const;

export function ModalSection({ pushToast }: { pushToast: PushToast }) {
  const [open, setOpen] = useState(false);
  const closeModal = useCallback(() => setOpen(false), []);

  function confirmLock() {
    setOpen(false);
    pushToast({
      tone: "success",
      title: "Escrow lock queued",
      message: "Batch #8f2a…c19e is ready for Testnet submission.",
    });
  }

  return (
    <SectionShell
      id="modal"
      index="12"
      eyebrow="Components"
      title="Modal"
      description="A modal interrupts only when a decision is consequential. Focus stays trapped inside, Escape and the backdrop close it, and one explicit action confirms the outcome."
    >
      <div className="space-y-4">
        <StoryCard
          title="Escrow confirmation"
          description="A realistic confirmation pattern: batch summary, risk note and a single commit action with a clear cancel path."
          meta="Live"
        >
          <div className="flex flex-col items-center justify-center rounded-[12px] border border-dashed border-ds-line-strong bg-ds-surface/70 px-5 py-10 text-center">
            <span className="grid h-10 w-10 place-items-center rounded-[10px] bg-ds-blue-soft text-ds-blue">
              <Icon name="lock" size={18} />
            </span>
            <p className="mb-0 mt-3.5 text-[14px] font-[560] tracking-[-0.015em] text-ds-ink">Lock batch escrow</p>
            <p className="mb-0 mt-1 max-w-[400px] text-[12.5px] leading-relaxed text-ds-muted">
              Review the batch total, recipient count and proof commitment before the Merkle root is published to
              Stellar Testnet.
            </p>
            <Button
              variant="accent"
              className="mt-4"
              leadingIcon={<Icon name="lock" size={16} />}
              onClick={() => setOpen(true)}
            >
              Open modal
            </Button>
          </div>
        </StoryCard>

        <div className="grid gap-4 md:grid-cols-3">
          {modalRules.map((rule, index) => (
            <Card key={rule.title} className="p-4 sm:p-5">
              <div className="flex items-center justify-between gap-3">
                <span className="grid h-8 w-8 place-items-center rounded-[8px] bg-ds-blue-soft text-ds-blue">
                  <Icon name="layout" size={16} />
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

      <Modal
        open={open}
        onClose={closeModal}
        title="Lock batch escrow?"
        description="Review the batch summary before committing its Merkle root to Stellar Testnet."
        footer={
          <>
            <Button variant="secondary" onClick={closeModal}>
              Cancel
            </Button>
            <Button variant="primary" leadingIcon={<Icon name="lock" size={16} />} onClick={confirmLock}>
              Lock batch escrow
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <dl className="m-0 divide-y divide-ds-line/70 overflow-hidden rounded-[12px] border border-ds-line bg-ds-surface-soft/70 px-4">
            {batchSummary.map(([label, value]) => (
              <div key={label} className="flex items-center justify-between gap-4 py-3">
                <dt className="text-[12.5px] text-ds-muted">{label}</dt>
                <dd className="m-0 text-[12.5px] font-medium tabular-nums text-ds-ink">{value}</dd>
              </div>
            ))}
          </dl>
          <div className="flex items-start gap-2.5 rounded-[12px] border border-ds-blue/15 bg-ds-blue-soft px-3.5 py-3">
            <span className="mt-0.5 shrink-0 text-ds-blue">
              <Icon name="info" size={16} />
            </span>
            <p className="m-0 text-[12.5px] leading-relaxed text-ds-ink-soft">
              Once the root is committed, salaries and recipient identities stay off-chain. Claims release only with a
              valid zero-knowledge proof.
            </p>
          </div>
        </div>
      </Modal>
    </SectionShell>
  );
}
