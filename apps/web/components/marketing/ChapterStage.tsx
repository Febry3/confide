"use client";

import type { ReactNode } from "react";
import { useSceneProgress } from "./useSceneProgress";

export default function ChapterStage({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const ref = useSceneProgress<HTMLDivElement>({ mode: "enter", pointer: true });

  return (
    <div ref={ref} className={`relative ${className ?? ""}`}>
      {children}
    </div>
  );
}
