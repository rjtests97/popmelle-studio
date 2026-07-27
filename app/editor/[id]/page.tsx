"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import JacketCanvas from "@/components/JacketCanvas";
import NameBuilder from "@/components/NameBuilder";
import PatchLibrary from "@/components/PatchLibrary";
import { LayersPanel, PropertiesPanel } from "@/components/SidePanels";
import {
  LETTERS,
  PATCHES,
  PATCH_MAP,
  SIZES,
  getDesign,
  getSize,
  saveDesign,
} from "@/lib/store";
import {
  checkCollisions,
  crownFits,
  layoutCrown,
  layoutName,
  suggestPlacement,
  uid,
} from "@/lib/layout";
import type { Design, DesignElement, FitReport, Patch } from "@/lib/types";
import {
  exportJPEG,
  exportPDF,
  exportPNG,
  exportWhatsAppCard,
  openWhatsApp,
  whatsappMessage,
} from "@/lib/export";

type Tab = "patches" | "layers" | "properties";

export default function EditorPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();

  const [design, setDesign] = useState<Design | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [tab, setTab] = useState<Tab>("patches");
  const [zoom, setZoom] = useState(1);
  const [showGuides, setShowGuides] = useState(true);
  const [report, setReport] = useState<FitReport | null>(null);
  const [saved, setSaved] = useState<"idle" | "saving" | "saved">("idle");
  const [busy, setBusy] = useState<string | null>(null);

  const past = useRef<Design[]>([]);
  const future = useRef<Design[]>([]);
  const nameSig = useRef<string>("");

  useEffect(() => {
    const found = getDesign(id);
    if (!found) router.replace("/");
    else setDesign(found);
  }, [id, router]);

  const size = useMemo(() => getSize(design?.jacketSize ?? 5), [design?.jacketSize]);

  // --- mutation helpers ----------------------------------------------------

  const commit = useCallback(() => {
    setDesign((cur) => {
      if (cur) {
        past.current = [...past.current.slice(-49), cur];
        future.current = [];
      }
      return cur;
    });
  }, []);

  const patchDesign = useCallback((patch: Partial<Design>) => {
    setDesign((cur) => (cur ? { ...cur, ...patch } : cur));
  }, []);

  const updateElement = useCallback((elId: string, patch: Partial<DesignElement>) => {
    setDesign((cur) =>
      cur
        ? { ...cur, elements: cur.elements.map((e) => (e.id === elId ? { ...e, ...patch } : e)) }
        : cur
    );
  }, []);

  // --- name + crown auto-layout -------------------------------------------
  // Only regenerated when the inputs actually change, so a designer's manual
  // nudges survive unrelated edits.

  useEffect(() => {
    if (!design) return;
    const sig = JSON.stringify([
      design.displayName,
      design.jacketSize,
      design.defaultLetterColor,
      design.nameColors,
    ]);
    if (sig === nameSig.current) return;
    nameSig.current = sig;

    const { elements, report: r } = layoutName(
      design.displayName,
      size,
      LETTERS,
      design.defaultLetterColor,
      design.nameColors
    );
    setReport(r);
    setDesign((cur) =>
      cur ? { ...cur, elements: [...elements, ...cur.elements.filter((e) => e.groupId !== "name")] } : cur
    );
  }, [design, size]);

  useEffect(() => {
    if (!design) return;
    const has = design.elements.some((e) => e.groupId === "crown");
    if (design.showCrown && !has) {
      const patch = PATCH_MAP.get(design.crownPatchId);
      if (patch) {
        const el = layoutCrown(size, patch);
        setDesign((cur) => (cur ? { ...cur, elements: [...cur.elements, el] } : cur));
      }
    } else if (!design.showCrown && has) {
      setDesign((cur) =>
        cur ? { ...cur, elements: cur.elements.filter((e) => e.groupId !== "crown") } : cur
      );
    }
  }, [design, size]);

  // --- autosave ------------------------------------------------------------

  useEffect(() => {
    if (!design) return;
    setSaved("saving");
    const t = setTimeout(() => {
      saveDesign(design);
      setSaved("saved");
    }, 400);
    return () => clearTimeout(t);
  }, [design]);

  // --- keyboard ------------------------------------------------------------

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) return;
      const sel = selectedIds[0];

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "y") {
        e.preventDefault();
        redo();
        return;
      }
      if (!sel) return;

      if (e.key === "Delete" || e.key === "Backspace") {
        e.preventDefault();
        commit();
        setDesign((cur) => (cur ? { ...cur, elements: cur.elements.filter((x) => x.id !== sel) } : cur));
        setSelectedIds([]);
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "d") {
        e.preventDefault();
        duplicate(sel);
        return;
      }
      const step = e.shiftKey ? 0.25 : 0.05;
      const moves: Record<string, [number, number]> = {
        ArrowLeft: [-step, 0],
        ArrowRight: [step, 0],
        ArrowUp: [0, -step],
        ArrowDown: [0, step],
      };
      const move = moves[e.key];
      if (move) {
        e.preventDefault();
        setDesign((cur) =>
          cur
            ? {
                ...cur,
                elements: cur.elements.map((x) =>
                  x.id === sel
                    ? { ...x, xIn: +(x.xIn + move[0]).toFixed(3), yIn: +(x.yIn + move[1]).toFixed(3) }
                    : x
                ),
              }
            : cur
        );
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedIds, commit]);

  function undo() {
    setDesign((cur) => {
      const prev = past.current.pop();
      if (!prev || !cur) return cur;
      future.current.push(cur);
      nameSig.current = "";
      return prev;
    });
  }

  function redo() {
    setDesign((cur) => {
      const next = future.current.pop();
      if (!next || !cur) return cur;
      past.current.push(cur);
      nameSig.current = "";
      return next;
    });
  }

  function addPatch(patch: Patch) {
    if (!design) return;
    commit();
    const at = suggestPlacement(patch, size, design.elements);
    const el: DesignElement = {
      id: uid("el"),
      kind: "patch",
      refId: patch.id,
      label: patch.name,
      xIn: at.xIn,
      yIn: at.yIn,
      widthIn: patch.widthIn,
      heightIn: patch.heightIn,
      rotation: 0,
      opacity: 1,
      flipX: false,
      locked: false,
      hidden: false,
    };
    setDesign((cur) => (cur ? { ...cur, elements: [...cur.elements, el] } : cur));
    setSelectedIds([el.id]);
    setTab("properties");
  }

  function duplicate(elId: string) {
    commit();
    setDesign((cur) => {
      if (!cur) return cur;
      const src = cur.elements.find((e) => e.id === elId);
      if (!src) return cur;
      const copy = { ...src, id: uid("el"), xIn: src.xIn + 0.4, yIn: src.yIn + 0.4, groupId: undefined };
      return { ...cur, elements: [...cur.elements, copy] };
    });
  }

  function reorder(elId: string, dir: -1 | 1) {
    commit();
    setDesign((cur) => {
      if (!cur) return cur;
      const arr = [...cur.elements];
      const i = arr.findIndex((e) => e.id === elId);
      const j = i + dir;
      if (i < 0 || j < 0 || j >= arr.length) return cur;
      [arr[i], arr[j]] = [arr[j], arr[i]];
      return { ...cur, elements: arr };
    });
  }

  const collisions = useMemo(
    () => (design ? checkCollisions(design.elements, size) : []),
    [design, size]
  );

  const crownWarning =
    design?.showCrown && !crownFits(size, PATCH_MAP.get(design.crownPatchId)!)
      ? `The crown is larger than the yoke area on size ${size.size}.`
      : null;

  async function runExport(kind: "png" | "jpg" | "pdf" | "whatsapp") {
    if (!design) return;
    setBusy(kind);
    try {
      if (kind === "png") await exportPNG(design, size, PATCH_MAP, "denim");
      if (kind === "jpg") await exportJPEG(design, size, PATCH_MAP);
      if (kind === "pdf") await exportPDF(design, size, PATCH_MAP);
      if (kind === "whatsapp") await exportWhatsAppCard(design, size, PATCH_MAP);
    } finally {
      setBusy(null);
    }
  }

  if (!design) {
    return <div className="p-10 text-sm text-gray-500">Loading…</div>;
  }

  const selected = design.elements.find((e) => e.id === selectedIds[0]) ?? null;

  return (
    <div className="flex h-screen flex-col bg-white">
      {/* Top bar */}
      <header className="flex shrink-0 items-center gap-3 border-b border-line px-4 py-2.5">
        <Link href="/" className="text-sm font-semibold hover:underline">
          ← Popmelle Studio
        </Link>
        <div className="ml-2 min-w-0 truncate text-sm text-gray-500">
          {design.orderId || "No order ID"} · {design.childName || "Unnamed"}
        </div>

        <div className="ml-auto flex items-center gap-2">
          <select
            className="field w-auto py-1.5 text-xs"
            value={design.status}
            onChange={(e) => patchDesign({ status: e.target.value as Design["status"] })}
          >
            {["Draft", "Sent", "Approved", "Changes Requested", "Production"].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
          <button className="btn-ghost btn-sm" onClick={undo} title="Ctrl+Z">Undo</button>
          <button className="btn-ghost btn-sm" onClick={redo} title="Ctrl+Shift+Z">Redo</button>
          <span className="w-14 text-right text-[11px] text-gray-400">
            {saved === "saving" ? "Saving…" : saved === "saved" ? "Saved" : ""}
          </span>
        </div>
      </header>

      <div className="flex min-h-0 flex-1">
        {/* Left rail */}
        <aside className="scroll-thin w-[300px] shrink-0 space-y-5 overflow-y-auto border-r border-line bg-panel p-4">
          <section>
            <h2 className="mb-2.5 text-sm font-bold">Order</h2>
            <div className="space-y-2">
              <input className="field" placeholder="Order ID" value={design.orderId}
                onChange={(e) => patchDesign({ orderId: e.target.value })} />
              <input className="field" placeholder="Customer name" value={design.customerName}
                onChange={(e) => patchDesign({ customerName: e.target.value })} />
              <div className="grid grid-cols-2 gap-2">
                <input className="field" placeholder="Child name" value={design.childName}
                  onChange={(e) => patchDesign({ childName: e.target.value })} />
                <input className="field" placeholder="Age" value={design.age}
                  onChange={(e) => patchDesign({ age: e.target.value })} />
              </div>
              <div>
                <label className="label">Jacket size</label>
                <select
                  className="field"
                  value={design.jacketSize}
                  onChange={(e) => {
                    commit();
                    patchDesign({ jacketSize: Number(e.target.value) });
                  }}
                >
                  {SIZES.sizes.map((s) => (
                    <option key={s.size} value={s.size}>
                      Size {s.size} — {s.years} — print {s.printArea.widthIn}&quot;×
                      {s.printArea.heightIn}&quot;
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </section>

          <section>
            <h2 className="mb-2.5 text-sm font-bold">Name</h2>
            <NameBuilder
              design={design}
              size={size}
              letters={LETTERS}
              report={report}
              onChange={patchDesign}
            />
          </section>

          <section>
            <h2 className="mb-2.5 text-sm font-bold">Notes</h2>
            <textarea
              className="field h-20 resize-none"
              placeholder="Anything the factory needs to know"
              value={design.notes}
              onChange={(e) => patchDesign({ notes: e.target.value })}
            />
          </section>
        </aside>

        {/* Canvas */}
        <main className="flex min-w-0 flex-1 flex-col bg-[#eef0f4]">
          <div className="flex shrink-0 items-center gap-2 border-b border-line bg-white px-4 py-2 text-xs">
            <button className="btn-ghost btn-sm" onClick={() => setZoom((z) => Math.max(0.25, +(z - 0.25).toFixed(2)))}>−</button>
            <span className="w-12 text-center tabular-nums">{Math.round(zoom * 100)}%</span>
            <button className="btn-ghost btn-sm" onClick={() => setZoom((z) => Math.min(4, +(z + 0.25).toFixed(2)))}>+</button>
            <button className="btn-ghost btn-sm" onClick={() => setZoom(1)}>Fit</button>
            <label className="ml-3 flex items-center gap-1.5">
              <input type="checkbox" className="accent-brand" checked={showGuides}
                onChange={(e) => setShowGuides(e.target.checked)} />
              Guides
            </label>
            <span className="ml-auto text-gray-400">
              Drag to move · arrows nudge · Delete removes · Ctrl+D duplicates
            </span>
          </div>

          <div className="scroll-thin flex-1 overflow-auto p-8">
            <div className="mx-auto w-fit">
              <JacketCanvas
                size={size}
                elements={design.elements}
                patchMap={PATCH_MAP}
                jacketColor={design.jacketColor}
                showGuides={showGuides}
                zoom={zoom}
                selectedIds={selectedIds}
                onSelect={setSelectedIds}
                onMove={(elId, xIn, yIn) => updateElement(elId, { xIn, yIn })}
                onCommit={commit}
              />
            </div>
          </div>

          {(collisions.length > 0 || crownWarning) && (
            <div className="shrink-0 border-t border-amber-200 bg-amber-50 px-4 py-2 text-xs text-amber-900">
              <span className="font-semibold">Check before sending:</span>{" "}
              {[crownWarning, ...collisions].filter(Boolean).join(" ")}
            </div>
          )}
        </main>

        {/* Right rail */}
        <aside className="flex w-[320px] shrink-0 flex-col border-l border-line bg-panel">
          <div className="flex shrink-0 border-b border-line">
            {(["patches", "layers", "properties"] as Tab[]).map((t) => (
              <button
                key={t}
                onClick={() => setTab(t)}
                className={`flex-1 px-2 py-2.5 text-xs font-semibold capitalize ${
                  tab === t ? "border-b-2 border-ink bg-white" : "text-gray-500"
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          <div className="flex min-h-0 flex-1 flex-col p-3">
            {tab === "patches" && <PatchLibrary book={PATCHES} onAdd={addPatch} />}
            {tab === "layers" && (
              <LayersPanel
                elements={design.elements}
                selectedIds={selectedIds}
                onSelect={setSelectedIds}
                onUpdate={updateElement}
                onReorder={reorder}
                onDelete={(elId) => {
                  commit();
                  setDesign((cur) =>
                    cur ? { ...cur, elements: cur.elements.filter((x) => x.id !== elId) } : cur
                  );
                }}
                onDuplicate={duplicate}
              />
            )}
            {tab === "properties" && (
              <PropertiesPanel element={selected} size={size} onUpdate={updateElement} onCommit={commit} />
            )}
          </div>

          <div className="shrink-0 space-y-2 border-t border-line bg-white p-3">
            <button className="btn-brand w-full" disabled={busy !== null}
              onClick={() => runExport("whatsapp")}>
              {busy === "whatsapp" ? "Building…" : "Download WhatsApp card"}
            </button>
            <button className="btn-ghost w-full"
              onClick={() => {
                navigator.clipboard?.writeText(whatsappMessage(design, size));
                openWhatsApp(design, size);
              }}>
              Open WhatsApp with message
            </button>
            <div className="grid grid-cols-3 gap-2">
              <button className="btn-ghost btn-sm" disabled={busy !== null} onClick={() => runExport("png")}>PNG</button>
              <button className="btn-ghost btn-sm" disabled={busy !== null} onClick={() => runExport("jpg")}>JPEG</button>
              <button className="btn-ghost btn-sm" disabled={busy !== null} onClick={() => runExport("pdf")}>PDF</button>
            </div>
            <p className="text-center text-[10px] text-gray-400">Exports render at 300 DPI</p>
          </div>
        </aside>
      </div>
    </div>
  );
}
