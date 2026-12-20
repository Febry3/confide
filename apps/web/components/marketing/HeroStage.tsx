"use client";

import type { ReactNode } from "react";
import { useSceneProgress } from "./useSceneProgress";

export default function HeroStage({ copy, art }: { copy: ReactNode; art: ReactNode }) {
  const ref = useSceneProgress<HTMLElement>({ mode: "sticky" });

  return (
    <section ref={ref} aria-labelledby="hero-heading" className="relative lg:h-[185vh]">
      <div className="lg:sticky lg:top-[68px] lg:flex lg:h-[calc(100vh-68px)] lg:items-center">
        <div className="mx-auto grid w-full max-w-[1320px] items-center gap-12 px-6 pb-16 pt-12 sm:px-10 lg:grid-cols-[minmax(0,1.04fr)_minmax(0,0.96fr)] lg:gap-10 lg:py-10 xl:px-14">
          {copy}
          {art}
        </div>
      </div>
    </section>
  );
}
