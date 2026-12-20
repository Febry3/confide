import type { ReactNode, SVGProps } from "react";

type DoodleProps = Omit<SVGProps<SVGSVGElement>, "children">;

function Doodle({
  className,
  viewBox,
  children,
  ...rest
}: DoodleProps & { viewBox: string; children: ReactNode }) {
  return (
    <svg
      viewBox={viewBox}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      className={className}
      {...rest}
    >
      {children}
    </svg>
  );
}

export function DoodleSparkle({ className, ...rest }: DoodleProps) {
  return (
    <Doodle viewBox="0 0 32 32" className={className} {...rest}>
      <path d="M16 3C16.9 10.2 21.8 15.1 29 16C21.8 16.9 16.9 21.8 16 29C15.1 21.8 10.2 16.9 3 16C10.2 15.1 15.1 10.2 16 3Z" />
    </Doodle>
  );
}

export function DoodleSquiggle({ className, ...rest }: DoodleProps) {
  return (
    <Doodle viewBox="0 0 120 24" className={className} {...rest}>
      <path d="M4 16C12 5 20 5 28 14C36 23 44 23 52 14C60 5 68 5 76 14C84 23 92 23 100 14C106 8 112 7 116 10" />
    </Doodle>
  );
}

export function DoodleLoop({ className, ...rest }: DoodleProps) {
  return (
    <Doodle viewBox="0 0 120 84" className={className} {...rest}>
      <path d="M8 68C16 34 44 12 68 18C88 23 90 48 72 52C54 56 46 32 68 22C86 14 102 22 110 38" />
      <path d="M100 29L111 40L97 43" />
    </Doodle>
  );
}

export function DoodlePlusCluster({ className, ...rest }: DoodleProps) {
  return (
    <Doodle viewBox="0 0 80 72" className={className} {...rest}>
      <path d="M14 12V24M8 18H20" />
      <path d="M52 8V18M47 13H57" />
      <path d="M34 38V52M27 45H41" />
      <path d="M66 40V50M61 45H71" />
      <path d="M12 56V66M7 61H17" />
    </Doodle>
  );
}

export function DoodleDottedArc({ className, ...rest }: DoodleProps) {
  return (
    <Doodle viewBox="0 0 120 120" className={className} {...rest}>
      <path
        d="M10 72C10 36 38 8 72 10C96 12 112 30 113 54"
        strokeWidth="3"
        strokeDasharray="0.1 9"
      />
      <path d="M108 86C104 102 92 112 76 114" strokeWidth="2" opacity="0.65" />
    </Doodle>
  );
}

export function DoodleCurvedArrow({ className, ...rest }: DoodleProps) {
  return (
    <Doodle viewBox="0 0 100 70" className={className} {...rest}>
      <path d="M8 54C28 20 62 12 88 26" />
      <path d="M78 14L90 27L74 32" />
    </Doodle>
  );
}

export function DoodleRings({ className, ...rest }: DoodleProps) {
  return (
    <Doodle viewBox="0 0 88 60" className={className} {...rest}>
      <ellipse cx="32" cy="30" rx="26" ry="18" />
      <ellipse cx="56" cy="30" rx="26" ry="18" opacity="0.6" />
      <path d="M44 9L48 15" />
    </Doodle>
  );
}

export function DoodleUnderline({ className, ...rest }: DoodleProps) {
  return (
    <Doodle
      viewBox="0 0 200 14"
      preserveAspectRatio="none"
      className={className}
      strokeWidth="2.4"
      {...rest}
    >
      <path d="M4 9C28 3 48 3 72 8C98 13 122 3 146 7C164 10 182 8 196 6" vectorEffect="non-scaling-stroke" />
    </Doodle>
  );
}
