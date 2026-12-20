"use client";

import { useEffect, useRef } from "react";

export type SceneMode = "sticky" | "enter" | "hero";

interface SceneOptions {
  readonly mode: SceneMode;
  readonly pointer?: boolean;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * Drives the `--p`, `--mx` and `--my` CSS custom properties on a scene element.
 * Purely presentational: works with the static CSS fallback when JS is absent and
 * collapses to the final composed state under prefers-reduced-motion.
 */
export function useSceneProgress<T extends HTMLElement>({ mode, pointer = true }: SceneOptions) {
  const ref = useRef<T | null>(null);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;

    element.classList.add("landing-scene");

    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const finePointerQuery = window.matchMedia("(pointer: fine)");
    const desktopQuery = window.matchMedia("(min-width: 1024px)");

    let frame = 0;
    let running = false;
    let visible = true;
    let targetP = 0;
    let currentP = 0;
    let targetX = 0;
    let targetY = 0;
    let currentX = 0;
    let currentY = 0;

    const writeStatic = () => {
      element.style.setProperty("--p", "1");
      element.style.setProperty("--mx", "0");
      element.style.setProperty("--my", "0");
    };

    const measure = () => {
      const rect = element.getBoundingClientRect();
      const viewport = window.innerHeight;
      if (mode === "sticky" && desktopQuery.matches) {
        const travel = Math.max(1, rect.height - viewport);
        targetP = clamp(-rect.top / travel, 0, 1);
      } else if (mode === "hero") {
        const travel = Math.max(1, viewport * 0.55);
        targetP = clamp((viewport * 0.2 - rect.top) / travel, 0, 1);
      } else {
        const travel = Math.max(1, viewport * 0.85);
        targetP = clamp((viewport * 0.82 - rect.top) / travel, 0, 1);
      }
    };

    const apply = () => {
      if (motionQuery.matches) {
        writeStatic();
        return;
      }
      measure();
      currentP += (targetP - currentP) * 0.16;
      currentX += (targetX - currentX) * 0.12;
      currentY += (targetY - currentY) * 0.12;
      element.style.setProperty("--p", currentP.toFixed(4));
      element.style.setProperty("--mx", currentX.toFixed(4));
      element.style.setProperty("--my", currentY.toFixed(4));
    };

    const tick = () => {
      if (!visible) {
        running = false;
        return;
      }
      apply();
      frame = window.requestAnimationFrame(tick);
    };

    const start = () => {
      if (running || motionQuery.matches) return;
      running = true;
      frame = window.requestAnimationFrame(tick);
    };

    const stop = () => {
      running = false;
      window.cancelAnimationFrame(frame);
    };

    const handlePointerMove = (event: PointerEvent) => {
      if (!pointer || !finePointerQuery.matches || motionQuery.matches) return;
      const rect = element.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      targetX = clamp(((event.clientX - rect.left) / rect.width - 0.5) * 2, -1, 1);
      targetY = clamp(((event.clientY - rect.top) / rect.height - 0.5) * 2, -1, 1);
    };

    const handlePointerLeave = () => {
      targetX = 0;
      targetY = 0;
    };

    const handleMotionChange = () => {
      if (motionQuery.matches) {
        stop();
        writeStatic();
      } else {
        start();
      }
    };

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        visible = entry.isIntersecting;
        if (visible) start();
        else stop();
      },
      { rootMargin: "25% 0px" },
    );

    if (motionQuery.matches) {
      writeStatic();
    } else {
      element.addEventListener("pointermove", handlePointerMove);
      element.addEventListener("pointerleave", handlePointerLeave);
      observer.observe(element);
      start();
    }

    motionQuery.addEventListener("change", handleMotionChange);

    return () => {
      stop();
      observer.disconnect();
      motionQuery.removeEventListener("change", handleMotionChange);
      element.removeEventListener("pointermove", handlePointerMove);
      element.removeEventListener("pointerleave", handlePointerLeave);
    };
  }, [mode, pointer]);

  return ref;
}
