// ---------------------------------------------------------------------------
// Name layout + fit engine
//
// The single most important rule in this file: chenille letter patches are
// PHYSICAL OBJECTS at fixed sizes. When a name is too wide we do NOT shrink
// the letters, because the factory cannot shrink them either. We wrap to a
// second line, and failing that we report that the name does not fit and let
// the designer choose a bigger jacket or a shorter name.
//
// Letters are also variable-width (an "I" is roughly half an "M"), so
// centring must sum real per-letter widths rather than multiply by a mean.
// ---------------------------------------------------------------------------

import type {
  DesignElement,
  FitReport,
  JacketSize,
  LetterBook,
  Patch,
} from "./types";

let seq = 0;
export function uid(prefix = "el"): string {
  seq += 1;
  return `${prefix}_${Date.now().toString(36)}_${seq.toString(36)}`;
}

export function sanitizeName(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z ]/g, "");
}

/** Width of a run of characters including inter-letter gaps. */
export function measure(chars: string, letters: LetterBook): number {
  const glyphs = chars.split("");
  if (glyphs.length === 0) return 0;
  let w = 0;
  glyphs.forEach((c, i) => {
    w += c === " " ? letters.wordGapIn : letters.metrics[c]?.widthIn ?? 1.8;
    if (i < glyphs.length - 1) w += letters.letterGapIn;
  });
  return w;
}

/**
 * Split a name into the fewest lines that each fit the available width.
 * Prefers breaking at spaces; falls back to a hard character break so that a
 * single long token still produces a usable answer.
 */
function wrap(name: string, available: number, letters: LetterBook): string[] {
  if (measure(name, letters) <= available) return [name];

  const words = name.split(" ").filter(Boolean);
  if (words.length > 1) {
    const lines: string[] = [];
    let cur = "";
    for (const word of words) {
      const attempt = cur ? `${cur} ${word}` : word;
      if (measure(attempt, letters) <= available) {
        cur = attempt;
      } else {
        if (cur) lines.push(cur);
        cur = word;
      }
    }
    if (cur) lines.push(cur);
    if (lines.every((l) => measure(l, letters) <= available)) return lines;
  }

  // Hard break — one long word.
  const lines: string[] = [];
  let cur = "";
  for (const ch of name.replace(/ /g, "")) {
    const attempt = cur + ch;
    if (measure(attempt, letters) <= available || cur === "") {
      cur = attempt;
    } else {
      lines.push(cur);
      cur = ch;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

export interface NameLayoutResult {
  elements: DesignElement[];
  report: FitReport;
}

/**
 * Produce centred, non-overlapping letter elements for a name.
 * Each letter is an independent element so a designer can still nudge one,
 * but they all share groupId "name" so re-running layout replaces the set.
 */
export function layoutName(
  rawName: string,
  size: JacketSize,
  letters: LetterBook,
  defaultColor: string,
  perLetterColors: Record<number, string> = {}
): NameLayoutResult {
  const name = sanitizeName(rawName).trim();
  const available = size.printArea.widthIn;
  const warnings: string[] = [];

  if (!name) {
    return {
      elements: [],
      report: {
        fits: true,
        lines: [],
        naturalWidthIn: 0,
        availableWidthIn: available,
        warnings: [],
      },
    };
  }

  const naturalWidth = measure(name, letters);
  const lines = wrap(name, available, letters);
  const lineHeight = letters.heightIn + 0.35;
  const blockHeight = lines.length * letters.heightIn + (lines.length - 1) * 0.35;

  let fits = lines.every((l) => measure(l, letters) <= available);

  if (lines.length > 1) {
    warnings.push(
      `"${name}" is ${naturalWidth.toFixed(1)}" wide but size ${size.size} only has ` +
        `${available.toFixed(1)}" — wrapped onto ${lines.length} lines.`
    );
  }
  if (blockHeight > size.printArea.heightIn * 0.6) {
    warnings.push(
      `The name block is ${blockHeight.toFixed(1)}" tall and leaves little room for patches.`
    );
    if (blockHeight > size.printArea.heightIn) fits = false;
  }
  if (!fits) {
    warnings.push(
      `This name cannot be placed on a size ${size.size} jacket at physical letter size. ` +
        `Recommend a larger size or a shorter name — the letters cannot be scaled down.`
    );
  }

  // Vertical anchor: top of the name block sits 18% into the printable area.
  const blockTop = size.printArea.yIn + size.printArea.heightIn * 0.18;
  const elements: DesignElement[] = [];
  let charIndex = 0;

  lines.forEach((line, li) => {
    const lineWidth = measure(line, letters);
    let cursor = size.backPanel.centerXIn - lineWidth / 2;
    const cy = blockTop + li * lineHeight + letters.heightIn / 2;

    for (const ch of line) {
      if (ch === " ") {
        cursor += letters.wordGapIn + letters.letterGapIn;
        charIndex += 1;
        continue;
      }
      const w = letters.metrics[ch]?.widthIn ?? 1.8;
      elements.push({
        id: uid("ltr"),
        kind: "letter",
        refId: ch,
        colorId: perLetterColors[charIndex] ?? defaultColor,
        label: `Letter ${ch}`,
        xIn: +(cursor + w / 2).toFixed(3),
        yIn: +cy.toFixed(3),
        widthIn: w,
        heightIn: letters.heightIn,
        rotation: 0,
        opacity: 1,
        flipX: false,
        locked: false,
        hidden: false,
        groupId: "name",
      });
      cursor += w + letters.letterGapIn;
      charIndex += 1;
    }
    charIndex += 1; // consume the line break
  });

  return {
    elements,
    report: {
      fits,
      lines,
      naturalWidthIn: naturalWidth,
      availableWidthIn: available,
      warnings,
    },
  };
}

/** Place the crown centred in the yoke zone above the name. */
export function layoutCrown(size: JacketSize, patch: Patch): DesignElement {
  const maxW = size.crownZone.maxWidthIn;
  const maxH = size.crownZone.maxHeightIn;
  // The crown is physical too. If the yoke is too small for it we flag rather
  // than resize, but we still place it so the designer can see the problem.
  return {
    id: uid("crown"),
    kind: "patch",
    refId: patch.id,
    label: patch.name,
    xIn: size.crownZone.centerXIn,
    yIn: size.crownZone.centerYIn,
    widthIn: patch.widthIn,
    heightIn: patch.heightIn,
    rotation: 0,
    opacity: 1,
    flipX: false,
    locked: false,
    hidden: false,
    groupId: "crown",
  };
}

export function crownFits(size: JacketSize, patch: Patch): boolean {
  return (
    patch.widthIn <= size.crownZone.maxWidthIn + 0.4 &&
    patch.heightIn <= size.crownZone.maxHeightIn + 0.3
  );
}

// --- Collision + bounds ----------------------------------------------------

export interface Box {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export function boxOf(el: DesignElement): Box {
  return {
    left: el.xIn - el.widthIn / 2,
    right: el.xIn + el.widthIn / 2,
    top: el.yIn - el.heightIn / 2,
    bottom: el.yIn + el.heightIn / 2,
  };
}

function overlapArea(a: Box, b: Box): number {
  const w = Math.min(a.right, b.right) - Math.max(a.left, b.left);
  const h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
  return w > 0 && h > 0 ? w * h : 0;
}

/**
 * Overlap and out-of-bounds checks, in inches. Chenille patches are thick and
 * stiff, so even a small overlap is a real production problem — the tolerance
 * here is deliberately tight.
 */
export function checkCollisions(
  elements: DesignElement[],
  size: JacketSize
): string[] {
  const issues: string[] = [];
  const visible = elements.filter((e) => !e.hidden);
  const pa = size.printArea;

  for (const el of visible) {
    if (el.groupId === "crown") continue; // crown lives in the yoke by design
    const b = boxOf(el);
    if (
      b.left < pa.xIn - 0.05 ||
      b.right > pa.xIn + pa.widthIn + 0.05 ||
      b.top < pa.yIn - 0.05 ||
      b.bottom > pa.yIn + pa.heightIn + 0.05
    ) {
      issues.push(`${el.label} sits outside the printable area.`);
    }
  }

  for (let i = 0; i < visible.length; i += 1) {
    for (let j = i + 1; j < visible.length; j += 1) {
      const a = visible[i];
      const c = visible[j];
      // Adjacent letters of the same name are allowed to sit close together.
      if (a.groupId === "name" && c.groupId === "name") continue;
      const area = overlapArea(boxOf(a), boxOf(c));
      if (area > 0.04) {
        issues.push(`${a.label} overlaps ${c.label}.`);
      }
    }
  }

  return Array.from(new Set(issues));
}

/** Suggest a free spot for a newly added patch, below the name block. */
export function suggestPlacement(
  patch: Patch,
  size: JacketSize,
  existing: DesignElement[]
): { xIn: number; yIn: number } {
  const pa = size.printArea;
  const nameBottom = existing
    .filter((e) => e.groupId === "name")
    .reduce((m, e) => Math.max(m, boxOf(e).bottom), pa.yIn);

  const bandTop = nameBottom + 0.6;
  const cols = 3;
  const colWidth = pa.widthIn / cols;

  for (let row = 0; row < 4; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const x = pa.xIn + colWidth * (col + 0.5);
      const y = bandTop + patch.heightIn / 2 + row * (patch.heightIn + 0.5);
      if (y + patch.heightIn / 2 > pa.yIn + pa.heightIn) continue;
      const candidate: Box = {
        left: x - patch.widthIn / 2,
        right: x + patch.widthIn / 2,
        top: y - patch.heightIn / 2,
        bottom: y + patch.heightIn / 2,
      };
      const clash = existing.some(
        (e) => !e.hidden && overlapArea(boxOf(e), candidate) > 0.02
      );
      if (!clash) return { xIn: +x.toFixed(3), yIn: +y.toFixed(3) };
    }
  }
  return {
    xIn: size.backPanel.centerXIn,
    yIn: pa.yIn + pa.heightIn * 0.7,
  };
}
