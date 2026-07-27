"use client";

import type { DesignElement, JacketSize } from "@/lib/types";

// --- Layers ----------------------------------------------------------------

interface LayersProps {
  elements: DesignElement[];
  selectedIds: string[];
  onSelect: (ids: string[]) => void;
  onUpdate: (id: string, patch: Partial<DesignElement>) => void;
  onReorder: (id: string, dir: -1 | 1) => void;
  onDelete: (id: string) => void;
  onDuplicate: (id: string) => void;
}

export function LayersPanel({
  elements,
  selectedIds,
  onSelect,
  onUpdate,
  onReorder,
  onDelete,
  onDuplicate,
}: LayersProps) {
  const ordered = [...elements].reverse(); // topmost first, like Photoshop

  return (
    <div className="scroll-thin flex-1 space-y-1 overflow-y-auto pr-1">
      {ordered.length === 0 && (
        <p className="py-8 text-center text-xs text-gray-400">
          Nothing on the jacket yet.
        </p>
      )}
      {ordered.map((el) => {
        const active = selectedIds.includes(el.id);
        return (
          <div
            key={el.id}
            onClick={() => onSelect([el.id])}
            className={`flex items-center gap-1 rounded-lg border px-2 py-1.5 text-xs ${
              active ? "border-ink bg-white" : "border-line bg-white/60 hover:bg-white"
            }`}
          >
            <button
              title={el.hidden ? "Show" : "Hide"}
              onClick={(e) => {
                e.stopPropagation();
                onUpdate(el.id, { hidden: !el.hidden });
              }}
              className="w-5 shrink-0 text-gray-400 hover:text-ink"
            >
              {el.hidden ? "○" : "●"}
            </button>
            <button
              title={el.locked ? "Unlock" : "Lock"}
              onClick={(e) => {
                e.stopPropagation();
                onUpdate(el.id, { locked: !el.locked });
              }}
              className="w-5 shrink-0 text-gray-400 hover:text-ink"
            >
              {el.locked ? "🔒" : "🔓"}
            </button>
            <input
              value={el.label}
              onClick={(e) => e.stopPropagation()}
              onChange={(e) => onUpdate(el.id, { label: e.target.value })}
              className="min-w-0 flex-1 truncate bg-transparent outline-none"
            />
            <div className="flex shrink-0 gap-0.5 text-gray-400">
              <button title="Bring forward" onClick={(e) => { e.stopPropagation(); onReorder(el.id, 1); }} className="px-1 hover:text-ink">↑</button>
              <button title="Send backward" onClick={(e) => { e.stopPropagation(); onReorder(el.id, -1); }} className="px-1 hover:text-ink">↓</button>
              <button title="Duplicate" onClick={(e) => { e.stopPropagation(); onDuplicate(el.id); }} className="px-1 hover:text-ink">⧉</button>
              <button title="Delete" onClick={(e) => { e.stopPropagation(); onDelete(el.id); }} className="px-1 hover:text-red-600">✕</button>
            </div>
          </div>
        );
      })}
    </div>
  );
}

// --- Properties ------------------------------------------------------------

interface PropsProps {
  element: DesignElement | null;
  size: JacketSize;
  onUpdate: (id: string, patch: Partial<DesignElement>) => void;
  onCommit: () => void;
}

export function PropertiesPanel({ element, size, onUpdate, onCommit }: PropsProps) {
  if (!element) {
    return (
      <p className="py-8 text-center text-xs text-gray-400">
        Select something on the jacket to edit its position.
      </p>
    );
  }

  const num = (
    label: string,
    key: "xIn" | "yIn" | "rotation" | "opacity",
    step: number,
    min?: number,
    max?: number
  ) => (
    <div>
      <label className="label">{label}</label>
      <input
        type="number"
        step={step}
        min={min}
        max={max}
        value={element[key]}
        onChange={(e) => onUpdate(element.id, { [key]: Number(e.target.value) } as Partial<DesignElement>)}
        onBlur={onCommit}
        className="field"
      />
    </div>
  );

  return (
    <div className="space-y-3">
      <div className="rounded-lg border border-line bg-white p-3">
        <div className="text-sm font-semibold">{element.label}</div>
        <div className="mt-1 text-xs text-gray-500">
          {element.widthIn}&quot; × {element.heightIn}&quot; — physical size, not adjustable
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        {num("X (in)", "xIn", 0.05)}
        {num("Y (in)", "yIn", 0.05)}
        {num("Rotation °", "rotation", 1, -180, 180)}
        {num("Opacity", "opacity", 0.05, 0.1, 1)}
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          className="btn-ghost btn-sm"
          onClick={() => {
            onUpdate(element.id, { xIn: size.backPanel.centerXIn });
            onCommit();
          }}
        >
          Centre horizontally
        </button>
        <button
          className="btn-ghost btn-sm"
          onClick={() => {
            onUpdate(element.id, { flipX: !element.flipX });
            onCommit();
          }}
        >
          Flip
        </button>
        <button
          className="btn-ghost btn-sm"
          onClick={() => {
            onUpdate(element.id, { rotation: 0 });
            onCommit();
          }}
        >
          Reset rotation
        </button>
      </div>
    </div>
  );
}
