"use client";

import { useEffect, useRef, useState } from "react";
import { OceanEngine } from "@/vendor/ascii-sharks/engine";
import type { SharkSpec } from "@/vendor/ascii-sharks/world";
import { useReadingLanguage } from "./reading-language";
import styles from "./ascii-shark.module.css";

// Three shark silhouettes from the original Haj roster documented by the
// upstream demo, with the three size ratios already used on the site.
// https://github.com/stackedlol/ascii-sharks/blob/main/pages/query.ts
const sharks: SharkSpec[] = [
  { kind: "greathammer", size: 1 },
  { kind: "tiger", size: 0.7 },
  { kind: "hammerhead", size: 0.84 },
];

export function AsciiShark() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<OceanEngine | null>(null);
  const [paused, setPaused] = useState(false);
  const english = useReadingLanguage() === "en";

  useEffect(() => {
    const canvas = canvasRef.current;
    if (typeof ResizeObserver === "undefined" || typeof IntersectionObserver === "undefined") return;
    if (!canvas?.getContext("2d", { alpha: true })) return;

    const engine = new OceanEngine(canvas, sharks, {
      theme: "light",
      transparentBackground: true,
      clearCentre: false,
      contain: false,
    });
    engineRef.current = engine;

    return () => {
      engineRef.current = null;
      engine.destroy();
    };
  }, []);

  const label = english
    ? (paused ? "Play shark animation" : "Pause shark animation")
    : (paused ? "播放鲨鱼动画" : "暂停鲨鱼动画");

  return (
    <>
      <canvas ref={canvasRef} className={styles.canvas} aria-hidden="true" />
      <button
        type="button"
        className={styles.control}
        aria-label={label}
        title={label}
        onClick={() => {
          engineRef.current?.setPaused(!paused);
          setPaused(!paused);
        }}
      >
        <span aria-hidden="true">{paused ? "▶" : "❚❚"}</span>
      </button>
    </>
  );
}
