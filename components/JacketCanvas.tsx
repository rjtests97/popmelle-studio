"use client";

// ---------------------------------------------------------------------------
// The editor canvas.
//
// Note what is deliberately absent: resize handles. A chenille patch is a
// physical object of fixed size, so letting a designer scale one would produce
// a preview the factory cannot reproduce. Designers may move, rotate and
// arrange — never resize.
// ---------------------------------------------------------------------------

import { useCallback, useEffect, useRef, useState } from "react";
import type { DesignElement, JacketSize, Patch } from "@/lib/types";
import { BLEED_IN, drawScene } from "@/lib/render";
import { boxOf } from "@/lib/layout";

const SNAP_IN = 0.08;

interface Props {
  size: JacketSize;
  elements: DesignElement[];
  patchMap: Map<string, Patch>;
  jacketColor: string;
  showGuides: boolean;
  zoom: number;
  selectedIds: string[];
  onSelect: (ids: string[]) => void;
  onMove: (id: string, xIn: number, yIn: number) => void;
  onCommit: () => void;
}

export default function JacketCanvas({
  size,
  elements,
  patchMap,
  jacketColor,
  showGuides,
  zoom,
  selectedIds,
  onSelect,
  onMove,
  onCommit,
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const dragRef = useRef<{ id: string; dx: number; dy: number } | null>(null);
  const [, forceRedraw] = useState(0);
  const [snapLines, setSnapLines] = useState<{ v: number[]; h: number[] }>({ v: [], h: [] });

  const basePPI = 46;
  const ppi = basePPI * zoom;
  const widthPx = Math.round((size.backPanel.widthIn + BLEED_IN * 2) * ppi);
  const heightPx = Math.round((size.backPanel.heightIn + BLEED_IN * 2) * ppi);

  const redraw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = widthPx * dpr;
    canvas.height = heightPx * dpr;
    canvas.style.width = `${widthPx}px`;
    canvas.style.height = `${heightPx}px`;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    drawScene(ctx, {
      size,
      elements,
      patchMap,
      ppi,
      jacketColor,
      showGuides,
      selectedIds,
      onAssetLoad: () => forceRedraw((n) => n + 1),
    });

    // Live snap indicators while dragging.
    if (snapLines.v.length || snapLines.h.length) {
      ctx.save();
      ctx.translate(BLEED_IN * ppi, BLEED_IN * ppi);
      ctx.strokeStyle = "#e0479e";
      ctx.lineWidth = 1.5;
      for (const x of snapLines.v) {
        ctx.beginPath();
        ctx.moveTo(x * ppi, 0);
        ctx.lineTo(x * ppi, size.backPanel.heightIn * ppi);
        ctx.stroke();
      }
      for (const y of snapLines.h) {
        ctx.beginPath();
        ctx.moveTo(0, y * ppi);
        ctx.lineTo(size.backPanel.widthIn * ppi, y * ppi);
        ctx.stroke();
      }
      ctx.restore();
    }
  }, [size, elements, patchMap, ppi, jacketColor, showGuides, selectedIds, widthPx, heightPx, snapLines]);

  useEffect(() => {
    redraw();
  }, [redraw]);

  /** Client pixels -> back-panel inches. */
  const toInches = (e: { clientX: number; clientY: number }) => {
    const rect = canvasRef.current!.getBoundingClientRect();
    return {
      xIn: (e.clientX - rect.left) / ppi - BLEED_IN,
      yIn: (e.clientY - rect.top) / ppi - BLEED_IN,
    };
  };

  const hitTest = (xIn: number, yIn: number): DesignElement | null => {
    for (let i = elements.length - 1; i >= 0; i -= 1) {
      const el = elements[i];
      if (el.hidden || el.locked) continue;
      const b = boxOf(el);
      if (xIn >= b.left && xIn <= b.right && yIn >= b.top && yIn <= b.bottom) return el;
    }
    return null;
  };

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const { xIn, yIn } = toInches(e);
    const hit = hitTest(xIn, yIn);
    if (!hit) {
      onSelect([]);
      return;
    }
    onSelect([hit.id]);
    dragRef.current = { id: hit.id, dx: xIn - hit.xIn, dy: yIn - hit.yIn };
    (e.target as HTMLCanvasElement).setPointerCapture(e.pointerId);
  };

  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    const { xIn, yIn } = toInches(e);
    let nx = xIn - drag.dx;
    let ny = yIn - drag.dy;

    const el = elements.find((x) => x.id === drag.id);
    if (!el) return;

    // Snap targets: panel centre, print-area edges and mid-line, plus the
    // centre lines of every other element.
    const pa = size.printArea;
    const vTargets = [size.backPanel.centerXIn, pa.xIn + el.widthIn / 2, pa.xIn + pa.widthIn - el.widthIn / 2];
    const hTargets = [pa.yIn + pa.heightIn / 2, pa.yIn + el.heightIn / 2, pa.yIn + pa.heightIn - el.heightIn / 2];
    for (const other of elements) {
      if (other.id === el.id || other.hidden) continue;
      vTargets.push(other.xIn);
      hTargets.push(other.yIn);
    }

    const activeV: number[] = [];
    const activeH: number[] = [];
    for (const t of vTargets) {
      if (Math.abs(nx - t) < SNAP_IN) {
        nx = t;
        activeV.push(t);
        break;
      }
    }
    for (const t of hTargets) {
      if (Math.abs(ny - t) < SNAP_IN) {
        ny = t;
        activeH.push(t);
        break;
      }
    }
    setSnapLines({ v: activeV, h: activeH });

    // Keep the patch on the garment.
    nx = Math.min(Math.max(nx, el.widthIn / 2), size.backPanel.widthIn - el.widthIn / 2);
    ny = Math.min(Math.max(ny, el.heightIn / 2), size.backPanel.heightIn - el.heightIn / 2);

    onMove(el.id, +nx.toFixed(3), +ny.toFixed(3));
  };

  const endDrag = () => {
    if (dragRef.current) {
      dragRef.current = null;
      setSnapLines({ v: [], h: [] });
      onCommit();
    }
  };

  return (
    <canvas
      ref={canvasRef}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      className="touch-none rounded-xl2 shadow-lg"
      style={{ cursor: dragRef.current ? "grabbing" : "grab" }}
    />
  );
}
