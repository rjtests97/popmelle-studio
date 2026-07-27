// ---------------------------------------------------------------------------
// Canvas renderer.
//
// One draw function serves both the on-screen editor and the 300 DPI export —
// only the pixelsPerInch differs, so what the designer approves is exactly
// what gets exported.
//
// ASSETS ARE OPTIONAL. If a real PNG exists at the element's image path it is
// used. If not, a vector stand-in is drawn so the app is fully usable before
// anyone has photographed the patch library. Drop PNGs into /public and they
// take over automatically with no code change.
// ---------------------------------------------------------------------------

import type { DesignElement, JacketSize, Patch } from "./types";
import { boxOf } from "./layout";

export const LETTER_HEX: Record<string, string> = {
  white: "#f7f3ea",
  "baby-blue": "#a8cfe8",
  lavender: "#b9a3dd",
  pink: "#f2b4c8",
  "hot-pink": "#e8367f",
  purple: "#8f5fc4",
  teal: "#2f9e93",
  yellow: "#e8cf4a",
  "neon-yellow": "#d6e83a",
  "neon-green": "#5fd13f",
  orange: "#e8552f",
};

export const PATCH_HEX: Record<string, string> = {
  Pink: "#f2b4c8",
  "Hot Pink": "#e8367f",
  Blue: "#3d6fb5",
  Purple: "#8f5fc4",
  Teal: "#2f9e93",
  Gold: "#d4a72c",
  White: "#f7f3ea",
  Black: "#23262d",
  Red: "#d63a35",
  Yellow: "#e8cf4a",
  Green: "#4a9e46",
  Brown: "#8a5a33",
  Rainbow: "#f2b4c8",
};

const GOLD = "#d9b64a";
const GOLD_DK = "#a8842a";

// --- Image cache -----------------------------------------------------------

type CacheEntry = { img: HTMLImageElement | null; state: "loading" | "ok" | "missing" };
const cache = new Map<string, CacheEntry>();

export function getImage(src: string, onLoad?: () => void): HTMLImageElement | null {
  const hit = cache.get(src);
  if (hit) return hit.state === "ok" ? hit.img : null;

  const entry: CacheEntry = { img: null, state: "loading" };
  cache.set(src, entry);
  const img = new Image();
  img.crossOrigin = "anonymous";
  img.onload = () => {
    entry.img = img;
    entry.state = "ok";
    onLoad?.();
  };
  img.onerror = () => {
    entry.state = "missing";
  };
  img.src = src;
  return null;
}

/** Resolve every asset a design needs, so export never races image loading. */
export function preload(srcs: string[]): Promise<void> {
  return Promise.all(
    srcs.map(
      (src) =>
        new Promise<void>((resolve) => {
          const hit = cache.get(src);
          if (hit && hit.state !== "loading") return resolve();
          const entry: CacheEntry = cache.get(src) ?? { img: null, state: "loading" };
          cache.set(src, entry);
          const img = new Image();
          img.crossOrigin = "anonymous";
          img.onload = () => {
            entry.img = img;
            entry.state = "ok";
            resolve();
          };
          img.onerror = () => {
            entry.state = "missing";
            resolve();
          };
          img.src = src;
        })
    )
  ).then(() => undefined);
}

// --- Denim ground ----------------------------------------------------------

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function drawDenim(
  ctx: CanvasRenderingContext2D,
  size: JacketSize,
  ppi: number,
  jacketColor: string
) {
  const w = size.backPanel.widthIn * ppi;
  const h = size.backPanel.heightIn * ppi;
  const base = jacketColor === "black" ? "#2c2f36" : "#3f6293";
  const dark = jacketColor === "black" ? "#1d1f24" : "#2c4670";
  const light = jacketColor === "black" ? "#3d4149" : "#5a7fb3";

  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, light);
  g.addColorStop(0.35, base);
  g.addColorStop(1, dark);
  ctx.save();
  roundRect(ctx, 0, 0, w, h, ppi * 0.25);
  ctx.clip();
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  // Twill weave — fine diagonal lines.
  ctx.globalAlpha = 0.07;
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = Math.max(1, ppi * 0.012);
  const step = ppi * 0.07;
  for (let i = -h; i < w + h; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + h, h);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // Seams: yoke line and hem band, with orange topstitching.
  const stitch = (y: number) => {
    ctx.strokeStyle = "rgba(0,0,0,0.25)";
    ctx.lineWidth = Math.max(1, ppi * 0.03);
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
    ctx.strokeStyle = "#d99a4e";
    ctx.lineWidth = Math.max(1, ppi * 0.022);
    ctx.setLineDash([ppi * 0.09, ppi * 0.06]);
    ctx.beginPath();
    ctx.moveTo(0, y + ppi * 0.05);
    ctx.lineTo(w, y + ppi * 0.05);
    ctx.stroke();
    ctx.setLineDash([]);
  };
  stitch(size.yokeDepthIn * ppi);
  stitch((size.backPanel.heightIn - size.hemDepthIn) * ppi);

  // Collar suggestion.
  ctx.fillStyle = "rgba(0,0,0,0.18)";
  const cw = size.backPanel.widthIn * 0.3 * ppi;
  roundRect(ctx, w / 2 - cw / 2, -ppi * 0.35, cw, ppi * 0.7, ppi * 0.15);
  ctx.fill();

  ctx.restore();

  ctx.strokeStyle = "rgba(0,0,0,0.28)";
  ctx.lineWidth = Math.max(1, ppi * 0.02);
  roundRect(ctx, 0, 0, w, h, ppi * 0.25);
  ctx.stroke();
}

// --- Guides ----------------------------------------------------------------

export function drawGuides(
  ctx: CanvasRenderingContext2D,
  size: JacketSize,
  ppi: number
) {
  const pa = size.printArea;
  ctx.save();
  ctx.setLineDash([ppi * 0.12, ppi * 0.1]);
  ctx.strokeStyle = "rgba(255,255,255,0.55)";
  ctx.lineWidth = Math.max(1, ppi * 0.015);
  ctx.strokeRect(pa.xIn * ppi, pa.yIn * ppi, pa.widthIn * ppi, pa.heightIn * ppi);

  ctx.strokeStyle = "rgba(255,120,190,0.6)";
  ctx.beginPath();
  ctx.moveTo(size.backPanel.centerXIn * ppi, 0);
  ctx.lineTo(size.backPanel.centerXIn * ppi, size.backPanel.heightIn * ppi);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(pa.xIn * ppi, (pa.yIn + pa.heightIn / 2) * ppi);
  ctx.lineTo((pa.xIn + pa.widthIn) * ppi, (pa.yIn + pa.heightIn / 2) * ppi);
  ctx.stroke();
  ctx.setLineDash([]);

  // Crown zone.
  const cz = size.crownZone;
  ctx.strokeStyle = "rgba(255,255,255,0.28)";
  ctx.strokeRect(
    (cz.centerXIn - cz.maxWidthIn / 2) * ppi,
    (cz.centerYIn - cz.maxHeightIn / 2) * ppi,
    cz.maxWidthIn * ppi,
    cz.maxHeightIn * ppi
  );
  ctx.restore();
}

// --- Vector stand-ins ------------------------------------------------------

function chenilleFace(
  ctx: CanvasRenderingContext2D,
  path: () => void,
  fill: string,
  ppi: number
) {
  ctx.save();
  path();
  ctx.strokeStyle = GOLD_DK;
  ctx.lineWidth = ppi * 0.14;
  ctx.lineJoin = "round";
  ctx.stroke();
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = ppi * 0.09;
  ctx.stroke();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.restore();
}

function drawLetterVector(
  ctx: CanvasRenderingContext2D,
  ch: string,
  w: number,
  h: number,
  hex: string,
  ppi: number
) {
  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const px = h * 0.98;
  ctx.font = `900 ${px}px "Arial Black", Impact, system-ui, sans-serif`;
  const m = ctx.measureText(ch);
  const sx = m.width > 0 ? Math.min(1, (w * 0.96) / m.width) : 1;
  ctx.scale(sx, 1);
  const x = 0;
  ctx.lineJoin = "round";
  ctx.strokeStyle = GOLD_DK;
  ctx.lineWidth = ppi * 0.16 / sx;
  ctx.strokeText(ch, x, 0);
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = ppi * 0.1 / sx;
  ctx.strokeText(ch, x, 0);
  ctx.fillStyle = hex;
  ctx.fillText(ch, x, 0);
  // Chenille loop texture hint.
  ctx.globalAlpha = 0.16;
  ctx.strokeStyle = "#000";
  ctx.lineWidth = ppi * 0.02 / sx;
  ctx.strokeText(ch, x, 0);
  ctx.restore();
}

function glyphPath(
  ctx: CanvasRenderingContext2D,
  glyph: string,
  w: number,
  h: number
) {
  const hw = w / 2;
  const hh = h / 2;
  ctx.beginPath();
  switch (glyph) {
    case "heart": {
      ctx.moveTo(0, hh * 0.85);
      ctx.bezierCurveTo(-hw * 1.3, hh * 0.05, -hw * 0.75, -hh, 0, -hh * 0.35);
      ctx.bezierCurveTo(hw * 0.75, -hh, hw * 1.3, hh * 0.05, 0, hh * 0.85);
      ctx.closePath();
      break;
    }
    case "star": {
      for (let i = 0; i < 10; i += 1) {
        const r = i % 2 === 0 ? 1 : 0.44;
        const a = (Math.PI / 5) * i - Math.PI / 2;
        const px = Math.cos(a) * hw * r;
        const py = Math.sin(a) * hh * r;
        i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
      }
      ctx.closePath();
      break;
    }
    case "crown": {
      ctx.moveTo(-hw, hh);
      ctx.lineTo(-hw * 0.85, -hh * 0.5);
      ctx.lineTo(-hw * 0.42, hh * 0.12);
      ctx.lineTo(0, -hh);
      ctx.lineTo(hw * 0.42, hh * 0.12);
      ctx.lineTo(hw * 0.85, -hh * 0.5);
      ctx.lineTo(hw, hh);
      ctx.closePath();
      break;
    }
    case "diamond": {
      ctx.moveTo(0, hh);
      ctx.lineTo(-hw, -hh * 0.25);
      ctx.lineTo(-hw * 0.55, -hh);
      ctx.lineTo(hw * 0.55, -hh);
      ctx.lineTo(hw, -hh * 0.25);
      ctx.closePath();
      break;
    }
    case "shield": {
      ctx.moveTo(0, hh);
      ctx.quadraticCurveTo(-hw, hh * 0.35, -hw, -hh);
      ctx.lineTo(hw, -hh);
      ctx.quadraticCurveTo(hw, hh * 0.35, 0, hh);
      ctx.closePath();
      break;
    }
    case "flower": {
      for (let i = 0; i < 6; i += 1) {
        const a = (Math.PI / 3) * i;
        ctx.moveTo(0, 0);
        ctx.arc(Math.cos(a) * hw * 0.55, Math.sin(a) * hh * 0.55, hw * 0.42, 0, Math.PI * 2);
      }
      break;
    }
    case "bow": {
      ctx.moveTo(0, 0);
      ctx.lineTo(-hw, -hh);
      ctx.lineTo(-hw, hh);
      ctx.closePath();
      ctx.moveTo(0, 0);
      ctx.lineTo(hw, -hh);
      ctx.lineTo(hw, hh);
      ctx.closePath();
      break;
    }
    case "paw": {
      ctx.arc(0, hh * 0.35, hw * 0.55, 0, Math.PI * 2);
      for (let i = 0; i < 4; i += 1) {
        const a = -Math.PI * 0.82 + (Math.PI * 0.64 * i) / 3;
        ctx.moveTo(Math.cos(a) * hw * 0.7, Math.sin(a) * hh * 0.7);
        ctx.arc(Math.cos(a) * hw * 0.7, Math.sin(a) * hh * 0.7, hw * 0.22, 0, Math.PI * 2);
      }
      break;
    }
    case "oval": {
      ctx.ellipse(0, 0, hw, hh, 0, 0, Math.PI * 2);
      break;
    }
    case "ball":
    case "smiley": {
      ctx.arc(0, 0, Math.min(hw, hh), 0, Math.PI * 2);
      break;
    }
    case "rainbow": {
      ctx.arc(0, hh * 0.6, hw, Math.PI, 0);
      ctx.closePath();
      break;
    }
    default: {
      const r = Math.min(hw, hh) * 0.35;
      ctx.moveTo(-hw + r, -hh);
      ctx.arcTo(hw, -hh, hw, hh, r);
      ctx.arcTo(hw, hh, -hw, hh, r);
      ctx.arcTo(-hw, hh, -hw, -hh, r);
      ctx.arcTo(-hw, -hh, hw, -hh, r);
      ctx.closePath();
    }
  }
}

function drawPatchVector(
  ctx: CanvasRenderingContext2D,
  patch: Patch,
  w: number,
  h: number,
  ppi: number
) {
  const fill = PATCH_HEX[patch.colors[0]] ?? "#f2b4c8";
  chenilleFace(ctx, () => glyphPath(ctx, patch.placeholderGlyph, w, h), fill, ppi);

  if (patch.placeholderGlyph === "smiley") {
    ctx.fillStyle = "#23262d";
    ctx.beginPath();
    ctx.arc(-w * 0.16, -h * 0.12, w * 0.055, 0, Math.PI * 2);
    ctx.arc(w * 0.16, -h * 0.12, w * 0.055, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#23262d";
    ctx.lineWidth = ppi * 0.05;
    ctx.beginPath();
    ctx.arc(0, h * 0.02, w * 0.24, 0.25 * Math.PI, 0.75 * Math.PI);
    ctx.stroke();
  }

  // Label the stand-in so nobody mistakes it for the real artwork.
  if (["wordmark", "figure", "square", "unicorn", "car", "animal", "bird"].includes(patch.placeholderGlyph)) {
    ctx.save();
    ctx.fillStyle = "rgba(20,22,28,0.86)";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `700 ${h * 0.2}px system-ui, sans-serif`;
    const words = patch.name.split(" ").slice(0, 2);
    words.forEach((word, i) =>
      ctx.fillText(word, 0, (i - (words.length - 1) / 2) * h * 0.24, w * 0.86)
    );
    ctx.restore();
  }
}

// --- Element drawing -------------------------------------------------------

export function letterAssetPath(ch: string, colorId: string): string {
  return `/letters/${ch}-${colorId}.png`;
}

function drawElement(
  ctx: CanvasRenderingContext2D,
  el: DesignElement,
  patchMap: Map<string, Patch>,
  ppi: number,
  onAssetLoad?: () => void
) {
  if (el.hidden) return;
  const w = el.widthIn * ppi;
  const h = el.heightIn * ppi;

  ctx.save();
  ctx.translate(el.xIn * ppi, el.yIn * ppi);
  ctx.rotate((el.rotation * Math.PI) / 180);
  if (el.flipX) ctx.scale(-1, 1);
  ctx.globalAlpha = el.opacity;

  // Soft drop shadow — chenille patches sit proud of the denim.
  ctx.shadowColor = "rgba(0,0,0,0.35)";
  ctx.shadowBlur = ppi * 0.09;
  ctx.shadowOffsetY = ppi * 0.045;

  if (el.kind === "letter") {
    const src = letterAssetPath(el.refId, el.colorId ?? "white");
    const img = getImage(src, onAssetLoad);
    if (img) {
      ctx.drawImage(img, -w / 2, -h / 2, w, h);
    } else {
      drawLetterVector(ctx, el.refId, w, h, LETTER_HEX[el.colorId ?? "white"] ?? "#f7f3ea", ppi);
    }
  } else {
    const patch = patchMap.get(el.refId);
    if (patch) {
      const img = getImage(patch.image, onAssetLoad);
      if (img) {
        ctx.drawImage(img, -w / 2, -h / 2, w, h);
      } else {
        drawPatchVector(ctx, patch, w, h, ppi);
      }
    }
  }
  ctx.restore();
}

// --- Scene -----------------------------------------------------------------

export interface SceneOptions {
  size: JacketSize;
  elements: DesignElement[];
  patchMap: Map<string, Patch>;
  ppi: number;
  jacketColor: string;
  showGuides: boolean;
  selectedIds?: string[];
  background?: "denim" | "white" | "transparent";
  onAssetLoad?: () => void;
}

/** Bleed around the back panel, in inches, so the jacket isn't flush to the edge. */
export const BLEED_IN = 1;

export function drawScene(ctx: CanvasRenderingContext2D, o: SceneOptions) {
  const { size, ppi } = o;
  const totalW = (size.backPanel.widthIn + BLEED_IN * 2) * ppi;
  const totalH = (size.backPanel.heightIn + BLEED_IN * 2) * ppi;

  ctx.clearRect(0, 0, totalW, totalH);
  if (o.background === "white") {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, totalW, totalH);
  }

  ctx.save();
  ctx.translate(BLEED_IN * ppi, BLEED_IN * ppi);

  if (o.background !== "transparent") {
    drawDenim(ctx, size, ppi, o.jacketColor);
  }
  if (o.showGuides) drawGuides(ctx, size, ppi);

  for (const el of o.elements) {
    drawElement(ctx, el, o.patchMap, ppi, o.onAssetLoad);
  }

  // Selection chrome — never exported.
  if (o.selectedIds?.length) {
    for (const el of o.elements) {
      if (!o.selectedIds.includes(el.id) || el.hidden) continue;
      const b = boxOf(el);
      ctx.save();
      ctx.strokeStyle = "#e0479e";
      ctx.lineWidth = Math.max(1.5, ppi * 0.022);
      ctx.setLineDash([ppi * 0.08, ppi * 0.06]);
      ctx.strokeRect(
        b.left * ppi,
        b.top * ppi,
        el.widthIn * ppi,
        el.heightIn * ppi
      );
      ctx.restore();
    }
  }

  ctx.restore();
}

/** Draw a single patch centred at the current origin — used for thumbnails. */
export function drawPatchStandalone(
  ctx: CanvasRenderingContext2D,
  patch: Patch,
  w: number,
  h: number,
  ppi: number,
  onLoad?: () => void
) {
  const img = getImage(patch.image, onLoad);
  if (img) ctx.drawImage(img, -w / 2, -h / 2, w, h);
  else drawPatchVector(ctx, patch, w, h, ppi);
}
