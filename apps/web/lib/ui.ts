export const ui = {
  card: "relative mb-[18px] rounded-[14px] border border-white/[0.08] bg-[linear-gradient(180deg,rgba(255,255,255,0.022),transparent_42%),#0e1014] p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.03)] sm:p-[22px]",
  eyebrow: "m-0 font-mono text-[10.5px] uppercase tracking-[0.12em] text-acid",
  muted: "text-[13px] text-muted",
  mono: "break-all font-mono text-[11.5px] tracking-[-0.01em]",

  btn: "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[9px] border border-transparent bg-ink px-3.5 py-2.5 text-[13px] font-semibold tracking-[-0.01em] text-canvas transition-[transform,opacity,background,border-color] duration-150 hover:-translate-y-px focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-acid disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:translate-y-0",
  btnSecondary:
    "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[9px] border border-white/15 bg-white/[0.055] px-3.5 py-2.5 text-[13px] font-semibold tracking-[-0.01em] text-ink transition-all duration-150 hover:-translate-y-px hover:bg-white/[0.09] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-acid disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:translate-y-0",
  btnAccent:
    "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[9px] border border-transparent bg-acid px-3.5 py-2.5 text-[13px] font-semibold tracking-[-0.01em] text-black transition-all duration-150 hover:-translate-y-px hover:brightness-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-acid disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:translate-y-0",
  btnDanger:
    "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-red-glow/25 bg-red-glow/10 px-2.5 py-1.5 text-xs font-semibold text-red-200 transition-colors hover:bg-red-glow/[0.17] disabled:cursor-not-allowed disabled:opacity-40",
  btnSmallSecondary:
    "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-white/15 bg-white/[0.055] px-2.5 py-1.5 text-xs font-semibold text-ink transition-colors hover:bg-white/[0.09] disabled:cursor-not-allowed disabled:opacity-40",

  input:
    "w-full rounded-lg border border-white/15 bg-elevated px-2.5 py-[7px] text-[12.5px] text-ink transition-colors placeholder:text-dim hover:border-white/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-acid",
  inputMono:
    "w-full rounded-lg border border-white/15 bg-elevated px-2.5 py-[7px] font-mono text-[11px] text-ink transition-colors placeholder:text-dim hover:border-white/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-acid",
  inputSmall:
    "w-[112px] rounded-lg border border-white/15 bg-elevated px-2.5 py-[7px] font-mono text-[11.5px] text-ink transition-colors hover:border-white/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-acid",

  badge:
    "mr-0.5 mb-0.5 mt-0.5 inline-flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-white/[0.04] px-2 py-1 font-mono text-[10px] tracking-[0.02em] text-muted",
  badgeOk:
    "mr-0.5 mb-0.5 mt-0.5 inline-flex items-center gap-1.5 rounded-full border border-emerald-glow/25 bg-emerald-glow/[0.09] px-2 py-1 font-mono text-[10px] tracking-[0.02em] text-emerald-200",
  badgeWarn:
    "mr-0.5 mb-0.5 mt-0.5 inline-flex items-center gap-1.5 rounded-full border border-amber-glow/25 bg-amber-glow/[0.09] px-2 py-1 font-mono text-[10px] tracking-[0.02em] text-amber-100",
  badgeError:
    "mr-0.5 mb-0.5 mt-0.5 inline-flex items-center gap-1.5 rounded-full border border-red-glow/25 bg-red-glow/[0.09] px-2 py-1 font-mono text-[10px] tracking-[0.02em] text-red-200",

  anomalyBase:
    "mb-[5px] flex items-start gap-1.5 rounded-lg border px-2 py-1.5 text-[11.5px] leading-[1.45]",
  anomalyError: "border-red-glow/25 bg-red-glow/[0.08] text-red-200",
  anomalyWarning: "border-amber-glow/25 bg-amber-glow/[0.08] text-amber-100",

  alertBase: "my-0 mt-3 rounded-[10px] border px-3 py-2.5 text-[12.5px]",
  alertError: "border-red-glow/25 bg-red-glow/[0.08] text-red-200",
  alertSuccess: "border-emerald-glow/25 bg-emerald-glow/[0.08] text-emerald-200",
  alertWarning: "border-amber-glow/25 bg-amber-glow/[0.08] text-amber-100",

  tableWrap: "overflow-x-auto rounded-[11px] border border-white/[0.08] bg-[#07080a]/45",
  table:
    "w-full min-w-[680px] border-collapse [&_tbody_tr:hover]:bg-white/[0.022] [&_tbody_tr:last-child_td]:border-b-0",
  th: "whitespace-nowrap border-b border-white/[0.08] bg-white/[0.025] px-3 py-[11px] text-left font-mono text-[9.5px] font-medium uppercase tracking-[0.09em] text-dim",
  td: "border-b border-white/[0.08] px-3 py-[11px] text-left align-top text-[12.5px] text-[#d7dae2]",

  chip: "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-white/[0.08] bg-white/[0.03] px-2.5 py-1 font-mono text-[9.5px] uppercase tracking-[0.06em] text-muted",
  chipAccent:
    "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-acid/25 bg-acid/[0.07] px-2.5 py-1 font-mono text-[9.5px] uppercase tracking-[0.06em] text-acid",
  metricCard:
    "min-w-0 rounded-xl border border-white/[0.08] bg-[linear-gradient(180deg,rgba(255,255,255,0.025),transparent),#0e1014] px-4 py-3.5",
  metricLabel: "block font-mono text-[9.5px] uppercase tracking-[0.08em] text-dim",
  metricValue:
    "mt-1 block overflow-hidden text-ellipsis whitespace-nowrap text-[22px] font-semibold tracking-[-0.04em] tabular-nums",
  metricSub: "mt-1 block text-[11px] text-dim",
  sectionHead: "mb-4 flex flex-wrap items-start justify-between gap-4",
  sectionHeadLeft: "flex items-start gap-3",
  stepIndex:
    "grid h-[30px] w-[30px] shrink-0 place-items-center rounded-[9px] border border-white/15 bg-white/[0.035] font-mono text-[10px] text-acid",
  stepTitle: "m-0 text-[17px] font-semibold tracking-[-0.03em]",
  stepDesc: "m-0 mt-1 max-w-[560px] text-xs text-muted",
  iconBox:
    "grid h-8 w-8 shrink-0 place-items-center rounded-[9px] border border-white/15 bg-white/[0.04] font-mono text-[11px] text-acid",
  batchField:
    "min-w-0 rounded-[10px] border border-white/[0.08] bg-white/[0.022] px-3 py-[11px]",
  batchFieldLabel: "font-mono text-[9.5px] uppercase tracking-[0.08em] text-dim",
  batchFieldValue: "mt-0.5 break-all text-[12.5px] text-ink",
  explorerLink: "border-b border-acid/25 pb-px text-[12.5px] text-acid hover:border-acid",
  inspectorPanel: "min-w-0",
  inspectorTitle: "mb-2 mt-0 font-mono text-[10px] font-medium uppercase tracking-[0.08em] text-dim",
  statusPanel: "rounded-[11px] border border-white/[0.08] bg-white/[0.025] p-3.5",
  statusRow: "mb-2.5 flex items-start gap-2 text-[12.5px] last:mb-0",
  statusKey: "min-w-[78px] pt-0.5 font-mono text-[10px] uppercase tracking-[0.06em] text-dim",
  statusVal: "break-all text-ink",
};
