export const ui = {
  card: "relative mb-[18px] rounded-[16px] border border-ds-line bg-ds-surface p-4 shadow-ds-card sm:p-[22px]",
  eyebrow: "m-0 text-xs font-medium text-ds-muted",
  muted: "text-[13px] text-ds-muted",
  mono: "break-all text-[12px] tabular-nums tracking-[-0.01em] text-ds-muted",

  btn: "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[10px] border border-transparent bg-ds-ink px-3.5 py-2.5 text-[13px] font-medium tracking-[-0.01em] text-white transition-[transform,opacity,background,border-color] duration-150 hover:-translate-y-px hover:bg-ds-ink-soft focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ds-blue/20 disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:translate-y-0",
  btnSecondary:
    "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[10px] border border-ds-line-strong/80 bg-ds-surface px-3.5 py-2.5 text-[13px] font-medium tracking-[-0.01em] text-ds-ink transition-all duration-150 hover:-translate-y-px hover:border-ds-line-strong hover:bg-ds-surface-soft focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ds-blue/20 disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:translate-y-0",
  btnAccent:
    "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[10px] border border-transparent bg-ds-blue px-3.5 py-2.5 text-[13px] font-medium tracking-[-0.01em] text-white shadow-[0_8px_18px_-10px_rgba(29,78,216,0.9)] transition-all duration-150 hover:-translate-y-px hover:bg-ds-blue-hover focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ds-blue/20 disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:translate-y-0",
  btnDanger:
    "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[10px] border border-ds-red/15 bg-ds-red-soft px-2.5 py-1.5 text-xs font-medium text-ds-red transition-colors duration-150 hover:bg-ds-red/10 disabled:cursor-not-allowed disabled:opacity-45",
  btnSmallSecondary:
    "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[10px] border border-ds-line-strong/80 bg-ds-surface px-2.5 py-1.5 text-xs font-medium text-ds-ink transition-colors duration-150 hover:bg-ds-surface-soft disabled:cursor-not-allowed disabled:opacity-45",

  input:
    "h-9 w-full rounded-[10px] border border-ds-line-strong/75 bg-ds-surface px-3 text-[12.5px] text-ds-ink shadow-[inset_0_1px_2px_rgba(15,28,46,0.035)] transition-colors placeholder:text-ds-faint hover:border-ds-line-strong focus:border-ds-blue focus:outline-none focus:ring-4 focus:ring-ds-blue/15",
  inputMono:
    "h-9 w-full rounded-[10px] border border-ds-line-strong/75 bg-ds-surface px-3 text-[12px] tabular-nums text-ds-ink shadow-[inset_0_1px_2px_rgba(15,28,46,0.035)] transition-colors placeholder:text-ds-faint hover:border-ds-line-strong focus:border-ds-blue focus:outline-none focus:ring-4 focus:ring-ds-blue/15",
  inputSmall:
    "h-9 w-[112px] rounded-[10px] border border-ds-line-strong/75 bg-ds-surface px-3 text-[12px] tabular-nums text-ds-ink shadow-[inset_0_1px_2px_rgba(15,28,46,0.035)] transition-colors hover:border-ds-line-strong focus:border-ds-blue focus:outline-none focus:ring-4 focus:ring-ds-blue/15",

  badge:
    "mr-0.5 mb-0.5 mt-0.5 inline-flex items-center gap-1.5 rounded-full border border-ds-line bg-ds-surface-soft px-2.5 py-1 text-[11px] font-medium leading-none text-ds-muted",
  badgeOk:
    "mr-0.5 mb-0.5 mt-0.5 inline-flex items-center gap-1.5 rounded-full border border-ds-green/15 bg-ds-green-soft px-2.5 py-1 text-[11px] font-medium leading-none text-ds-green",
  badgeWarn:
    "mr-0.5 mb-0.5 mt-0.5 inline-flex items-center gap-1.5 rounded-full border border-ds-amber/15 bg-ds-amber-soft px-2.5 py-1 text-[11px] font-medium leading-none text-ds-amber",
  badgeError:
    "mr-0.5 mb-0.5 mt-0.5 inline-flex items-center gap-1.5 rounded-full border border-ds-red/15 bg-ds-red-soft px-2.5 py-1 text-[11px] font-medium leading-none text-ds-red",

  anomalyBase:
    "mb-[5px] flex items-start gap-1.5 rounded-[10px] border px-2.5 py-2 text-[11.5px] leading-[1.45]",
  anomalyError: "border-ds-red/15 bg-ds-red-soft text-ds-red",
  anomalyWarning: "border-ds-amber/15 bg-ds-amber-soft text-ds-amber",

  alertBase: "my-0 mt-3 rounded-[12px] border px-3.5 py-3 text-[12.5px] leading-relaxed",
  alertError: "border-ds-red/15 bg-ds-red-soft text-ds-red",
  alertSuccess: "border-ds-green/15 bg-ds-green-soft text-ds-green",
  alertWarning: "border-ds-amber/15 bg-ds-amber-soft text-ds-amber",

  tableWrap: "overflow-x-auto rounded-[12px] border border-ds-line bg-ds-surface",
  table:
    "w-full min-w-[680px] border-collapse [&_tbody_tr:hover]:bg-ds-surface-soft/60 [&_tbody_tr:last-child_td]:border-b-0",
  th: "whitespace-nowrap border-b border-ds-line bg-ds-surface-soft/70 px-3 py-[11px] text-left text-[11.5px] font-medium text-ds-muted",
  td: "border-b border-ds-line/70 px-3 py-[11px] text-left align-top text-[12.5px] text-ds-ink-soft",

  chip: "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-ds-line bg-ds-surface-soft px-2.5 py-1 text-[11px] font-medium leading-none text-ds-muted",
  chipAccent:
    "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-ds-blue/15 bg-ds-blue-soft px-2.5 py-1 text-[11px] font-medium leading-none text-ds-blue",
  metricCard: "min-w-0 rounded-[16px] border border-ds-line bg-ds-surface px-4 py-3.5 shadow-ds-card",
  metricLabel: "block text-[11.5px] font-medium text-ds-muted",
  metricValue:
    "mt-1 block overflow-hidden text-ellipsis whitespace-nowrap text-[22px] font-[560] tracking-[-0.04em] tabular-nums text-ds-ink",
  metricSub: "mt-1 block text-[11.5px] text-ds-faint",
  sectionHead: "mb-4 flex flex-wrap items-start justify-between gap-4",
  sectionHeadLeft: "flex items-start gap-3",
  stepIndex:
    "grid h-[30px] w-[30px] shrink-0 place-items-center rounded-[8px] border border-ds-line bg-ds-surface-soft text-[11px] font-medium text-ds-blue",
  stepTitle: "m-0 text-[17px] font-[560] tracking-[-0.03em] text-ds-ink",
  stepDesc: "m-0 mt-1 max-w-[560px] text-xs text-ds-muted",
  iconBox:
    "grid h-8 w-8 shrink-0 place-items-center rounded-[8px] border border-ds-line bg-ds-surface-soft text-[11px] font-medium text-ds-blue",
  batchField: "min-w-0 rounded-[12px] border border-ds-line bg-ds-surface-soft/60 px-3 py-[11px]",
  batchFieldLabel: "text-[11.5px] font-medium text-ds-muted",
  batchFieldValue: "mt-0.5 break-all text-[12.5px] text-ds-ink",
  explorerLink: "border-b border-ds-blue/25 pb-px text-[12.5px] font-medium text-ds-blue hover:border-ds-blue",
  inspectorPanel: "min-w-0",
  inspectorTitle: "mb-2 mt-0 text-[11.5px] font-medium text-ds-muted",
  statusPanel: "rounded-[12px] border border-ds-line bg-ds-surface-soft/60 p-3.5",
  statusRow: "mb-2.5 flex items-start gap-2 text-[12.5px] last:mb-0",
  statusKey: "min-w-[78px] pt-0.5 text-[11.5px] font-medium text-ds-muted",
  statusVal: "break-all text-ds-ink",
};
