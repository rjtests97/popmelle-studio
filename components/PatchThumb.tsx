"use client";

import { useEffect, useRef, useState } from "react";
import type { Patch } from "@/lib/types";
import { drawPatchStandalone } from "@/lib/render";

export default function PatchThumb({ patch, px = 54 }: { patch: Patch; px?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [, tick] = useState(0);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = px * dpr;
    canvas.height = px * dpr;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, px, px);

    // Fit the patch's true aspect ratio into the square.
    const scale = (px * 0.86) / Math.max(patch.widthIn, patch.heightIn);
    ctx.translate(px / 2, px / 2);
    drawPatchStandalone(
      ctx,
      patch,
      patch.widthIn * scale,
      patch.heightIn * scale,
      scale,
      () => tick((n) => n + 1)
    );
  }, [patch, px]);

  return <canvas ref={ref} style={{ width: px, height: px }} />;
}
