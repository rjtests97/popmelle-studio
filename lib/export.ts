// ---------------------------------------------------------------------------
// Export pipeline.
//
// Exports re-run the exact same drawScene() used on screen, just at 300 DPI
// instead of screen resolution. That is what guarantees the approved preview
// and the exported file are the same design.
// ---------------------------------------------------------------------------

import type { Design, JacketSize, Patch } from "./types";
import { BLEED_IN, drawScene, letterAssetPath, preload } from "./render";

export type Background = "denim" | "white" | "transparent";

async function renderToCanvas(
  design: Design,
  size: JacketSize,
  patchMap: Map<string, Patch>,
  ppi: number,
  background: Background
): Promise<HTMLCanvasElement> {
  // Resolve assets first so nothing renders as a stand-in by accident.
  const srcs: string[] = [];
  for (const el of design.elements) {
    if (el.kind === "letter") srcs.push(letterAssetPath(el.refId, el.colorId ?? "white"));
    else {
      const p = patchMap.get(el.refId);
      if (p) srcs.push(p.image);
    }
  }
  await preload(srcs);

  const canvas = document.createElement("canvas");
  canvas.width = Math.round((size.backPanel.widthIn + BLEED_IN * 2) * ppi);
  canvas.height = Math.round((size.backPanel.heightIn + BLEED_IN * 2) * ppi);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D context unavailable");

  drawScene(ctx, {
    size,
    elements: design.elements,
    patchMap,
    ppi,
    jacketColor: design.jacketColor,
    showGuides: false,
    background,
  });
  return canvas;
}

function download(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality?: number) {
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("toBlob failed"))),
      type,
      quality
    )
  );
}

export function fileStem(design: Design): string {
  const safe = (s: string) => (s || "untitled").replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-|-$/g, "");
  return `${safe(design.orderId)}-${safe(design.displayName || design.childName)}-size${design.jacketSize}`;
}

export async function exportPNG(
  design: Design,
  size: JacketSize,
  patchMap: Map<string, Patch>,
  background: Background,
  dpi = 300
) {
  const canvas = await renderToCanvas(design, size, patchMap, dpi, background);
  download(await canvasToBlob(canvas, "image/png"), `${fileStem(design)}-${dpi}dpi.png`);
}

export async function exportJPEG(
  design: Design,
  size: JacketSize,
  patchMap: Map<string, Patch>,
  dpi = 300
) {
  const canvas = await renderToCanvas(design, size, patchMap, dpi, "white");
  download(await canvasToBlob(canvas, "image/jpeg", 0.94), `${fileStem(design)}-${dpi}dpi.jpg`);
}

// --- Minimal PDF writer ----------------------------------------------------
// Wraps a JPEG in a single-page PDF at true physical dimensions, so the page
// measures the same inches as the jacket. No external dependency.

export function buildPDF(jpeg: Uint8Array, pxW: number, pxH: number, dpi: number): Blob {
  const ptW = (pxW / dpi) * 72;
  const ptH = (pxH / dpi) * 72;
  const enc = new TextEncoder();
  const chunks: Uint8Array[] = [];
  const offsets: number[] = [];
  let length = 0;

  const push = (data: Uint8Array | string) => {
    const bytes = typeof data === "string" ? enc.encode(data) : data;
    chunks.push(bytes);
    length += bytes.length;
  };
  const startObj = () => offsets.push(length);

  push("%PDF-1.4\n%\xE2\xE3\xCF\xD3\n");

  startObj();
  push("1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n");

  startObj();
  push("2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n");

  startObj();
  push(
    `3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${ptW.toFixed(2)} ${ptH.toFixed(
      2
    )}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>\nendobj\n`
  );

  startObj();
  push(
    `4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${pxW} /Height ${pxH} ` +
      `/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`
  );
  push(jpeg);
  push("\nendstream\nendobj\n");

  const content = `q\n${ptW.toFixed(2)} 0 0 ${ptH.toFixed(2)} 0 0 cm\n/Im0 Do\nQ\n`;
  startObj();
  push(`5 0 obj\n<< /Length ${content.length} >>\nstream\n${content}endstream\nendobj\n`);

  const xrefStart = length;
  let xref = `xref\n0 ${offsets.length + 1}\n0000000000 65535 f \n`;
  for (const off of offsets) xref += `${off.toString().padStart(10, "0")} 00000 n \n`;
  push(xref);
  push(
    `trailer\n<< /Size ${offsets.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`
  );

  return new Blob(chunks as BlobPart[], { type: "application/pdf" });
}

export async function exportPDF(
  design: Design,
  size: JacketSize,
  patchMap: Map<string, Patch>,
  dpi = 300
) {
  const canvas = await renderToCanvas(design, size, patchMap, dpi, "white");
  const blob = await canvasToBlob(canvas, "image/jpeg", 0.95);
  const bytes = new Uint8Array(await blob.arrayBuffer());
  download(buildPDF(bytes, canvas.width, canvas.height, dpi), `${fileStem(design)}.pdf`);
}

// --- WhatsApp approval card ------------------------------------------------

const CARD_W = 1080;
const CARD_H = 1500;

export async function buildWhatsAppCard(
  design: Design,
  size: JacketSize,
  patchMap: Map<string, Patch>
): Promise<HTMLCanvasElement> {
  const jacket = await renderToCanvas(design, size, patchMap, 150, "denim");

  const c = document.createElement("canvas");
  c.width = CARD_W;
  c.height = CARD_H;
  const ctx = c.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D context unavailable");

  const bg = ctx.createLinearGradient(0, 0, 0, CARD_H);
  bg.addColorStop(0, "#fff7fb");
  bg.addColorStop(1, "#f4f5f8");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, CARD_W, CARD_H);

  ctx.fillStyle = "#e0479e";
  ctx.fillRect(0, 0, CARD_W, 14);

  ctx.textAlign = "center";
  ctx.fillStyle = "#12141a";
  ctx.font = '800 62px "Georgia", serif';
  ctx.fillText("POPMELLE", CARD_W / 2, 108);
  ctx.font = "500 26px system-ui, sans-serif";
  ctx.fillStyle = "#6b7280";
  ctx.fillText("Custom Jacket — Design Approval", CARD_W / 2, 150);

  // Jacket image, fitted into the card.
  const boxTop = 200;
  const boxH = 860;
  const scale = Math.min((CARD_W - 160) / jacket.width, boxH / jacket.height);
  const dw = jacket.width * scale;
  const dh = jacket.height * scale;
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.18)";
  ctx.shadowBlur = 40;
  ctx.shadowOffsetY = 14;
  ctx.drawImage(jacket, (CARD_W - dw) / 2, boxTop + (boxH - dh) / 2, dw, dh);
  ctx.restore();

  // Details block.
  const rows: [string, string][] = [
    ["Order", design.orderId || "—"],
    ["Child", design.childName || "—"],
    ["Name on jacket", design.displayName || "—"],
    ["Age", design.age || "—"],
    ["Jacket size", `${size.size}  (${size.years})`],
  ];
  let y = 1120;
  ctx.textAlign = "left";
  for (const [k, v] of rows) {
    ctx.fillStyle = "#8b91a1";
    ctx.font = "500 27px system-ui, sans-serif";
    ctx.fillText(k, 110, y);
    ctx.fillStyle = "#12141a";
    ctx.font = "700 29px system-ui, sans-serif";
    ctx.textAlign = "right";
    ctx.fillText(v, CARD_W - 110, y);
    ctx.textAlign = "left";
    ctx.strokeStyle = "#e4e7ec";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(110, y + 20);
    ctx.lineTo(CARD_W - 110, y + 20);
    ctx.stroke();
    y += 66;
  }

  ctx.textAlign = "center";
  ctx.fillStyle = "#6b7280";
  ctx.font = "500 25px system-ui, sans-serif";
  ctx.fillText(
    "Please confirm the spelling and patch placement before we begin.",
    CARD_W / 2,
    CARD_H - 62
  );

  return c;
}

export async function exportWhatsAppCard(
  design: Design,
  size: JacketSize,
  patchMap: Map<string, Patch>
) {
  const card = await buildWhatsAppCard(design, size, patchMap);
  download(await canvasToBlob(card, "image/jpeg", 0.92), `${fileStem(design)}-approval.jpg`);
}

export function whatsappMessage(design: Design, size: JacketSize): string {
  return [
    `Hi ${design.customerName || "there"}! 👋`,
    ``,
    `Here's the preview for order ${design.orderId}.`,
    ``,
    `Name on jacket: ${design.displayName}`,
    `Jacket size: ${size.size} (${size.years})`,
    ``,
    `Please check the spelling and placement and reply APPROVE so we can start production. 💕`,
    `— Team Popmelle`,
  ].join("\n");
}

export function openWhatsApp(design: Design, size: JacketSize) {
  const text = encodeURIComponent(whatsappMessage(design, size));
  window.open(`https://wa.me/?text=${text}`, "_blank", "noopener");
}
